/**
 * Core Sketch
 * @param {*} options 
 * @param {*} dropZone
 * 
 * dependencies
 * @extend
 */
function Sketch(options, dropZone) {
    this.options = Object.assign({
        width: 500,
        height: 500,
        id: '_canvas_' + +new Date
    }, (options || {}));
    this.color = 'rgb(0,0,0)';
    this.lineWidth = 2;
    this.eraserMode = false;
    this.currentRandomColor = "";
    // default colors
    this.size = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 29, 30];
    this.arrowPositions = ['', 'B', 'T', 'TB'];
    this._events = {};
    this.shapes = Object({
        rect: (definition) => {
            this.ctx.beginPath();
            if (isArray(definition.points)) {
                definition.points.forEach((point) => {
                    var color = point.color || definition.color || fillStyle;
                    if (!point.stroke) {
                        this.ctx.fillStyle = color;
                        this.ctx.fillRect(point.x, point.y, point.w, point.h);
                    } else {
                        // stroke
                        this.ctx.strokeStyle = color;
                        this.ctx.strokeRect(point.x, point.y, point.w, point.h);
                    }
                });
            }
            this.ctx.closePath();
        }
    });

    this.stateManager = new CanvasStateMananger();
    /**
     * generate our canvas
     * for drawing
     */
    this.canvas = document.createElement('canvas');
    this.ctx = ret.canvas.getContext("2d");

    /**
     * 
     * @param {*} randomColor
     */
    this.getStyle = function (randomColor) {
        if (randomColor) {
            return this.colorPicker.rgb();
        } else {
            return this.color;
        }
    };

    this.generateGradient = function (definition) {
        var gradient = this.ctx.createLinearGradient(definition.x, definition.y, definition.x2, definition.y2);
        definition.gradient.forEach(function (def) {
            gradient.addColorStop(def.point, def.color);
        });

        return gradient;
    };


    /**
     * 
     * @param {*} event 
     * @param {*} pushToStack 
     */
    this.addToStack = function (event, pushToStack) {
        if (pushToStack) {
            this.stateManager.pushStack(event);
            this.trigger('interact.send', [event]);
        }
    };

    for (var prop in this.options) {
        this.canvas.setAttribute(prop, this.options[prop]);
    }

    if (dropZone) {
        dropZone.appendChild(this.canvas);
    }
}

Sketch.prototype.setPenSize = function (size) {
    if (size === 'default') {
        this.lineWidth = 2;
    } else {
        this.lineWidth = parseInt(size);
    }
}

Sketch.prototype.setColor = function (color) {
    this.color = color || this.color;
    return this;
};

Sketch.prototype.reScale = function (obj) {
    if (this.options.id == obj.user) {
        this.canvas.width = obj.stack.width;
        this.canvas.height = obj.stack.height;
    }
};

Sketch.prototype.clear = function () {
    // remove images
    this.stateManager.reset(Sketch.image.removeImage);
    Sketch.eraseCanvas.call(this);
    this.trigger('interact.send', [{
        event: "clear"
    }]);
};

Sketch.prototype.eraser = function () {
    this.stateManager.setDrawingState('eraser', {
        down: (x, y) => {
            this.stateManager.addState(x, y);
            Sketch.erase.call(this, x, y, true);
        },
        move: (x, y) => {
            Sketch.erase.call(this, x, y, true);
        },
        end: (x, y) => {
            Sketch.erase.call(this, x, y, true);
            this.stateManager.endState(x, y);
        }
    });
};

Sketch.prototype.undo = function () {
    var poppedState = this.stateManager.pop();
    Sketch.image.removeImage(poppedState);
    this.stateManager.valid = false;
    Sketch.redraw.call(this);
    poppedState = null;
};

/**
 * free hand drawing
 */
Sketch.prototype.freeHand = function () {
    this.stateManager.setDrawingState('freeHand', {
        down: (x, y) => {
            this.stateManager.addState(x, y);
            Sketch.pencilOnBoard.apply(this, [{
                color: this.getStyle(false),
                x: x,
                y: y,
                lineWidth: this.lineWidth
            }, true]);
        },
        move: (x, y, px, py) => {
            Sketch.freeHand.apply(this, [{
                x: px,
                y: py,
                x2: x,
                y2: y,
                color: this.getStyle(false),
                lineWidth: this.lineWidth,
            }, true]);
        },
        end: (x, y) => {
            // update state
            this.stateManager.endState(x, y);
        }
    }, false);
};

Sketch.prototype.dragSelect = function () {
    this.stateManager.setDrawingState('drag', {
        down: (x, y) => {
            this.stateManager.contains(x, y, true);
        },
        move: (x, y, px, py) => {
            var cx = (x - px),
                cy = (y - py);
            this.stateManager.forEach(state => {
                /**
                 * update the definition
                 */
                if (state.isSelected) {
                    state.stacks[0].arg[0].x += cx;
                    state.stacks[0].arg[0].y += cy;
                    this.stateManager.valid = false;
                    Sketch.redraw.call(this, state);
                }
            });
        },
        end: () => {
            this.stateManager.forEach(function (state) {
                /**
                 * update the definition
                 */
                state.isSelected = false;
            });
        }
    });
};

Sketch.prototype.fill = function () {
    var curObject = null;
    this.stateManager.setDrawingState('fill', {
        down: (x, y) => {
            curObject = this.stateManager.contains(x, y, false);
        },
        move: function () { },
        end: () => {
            if (!curObject) return;
            Sketch.colorPicker.open({
                total: 3
            }, this.canvas.parentNode, (colorObj) => {
                var definition = curObject.state.stacks[0].arg[0];
                definition.type = "fill";
                if (colorObj) {
                    if (colorObj.gradient) {
                        definition.gradient = colorObj.gradient;
                    } else {
                        definition.color = colorObj.rgb;
                    }
                }

                this.stateManager.valid = false;
                Sketch.redraw.call(this);
            });
        },
        onStateChange: function () {
            curObject = null;
        }
    });
}

/**
 * Core Select options
 * onclick on an item select the item 
 * based on there type
 */

Sketch.prototype.select = function () {
    var shapeEditorInstance = false,
        curObject = null;
    this.stateManager.setDrawingState('select', {
        down: (x, y) => {
            var selectedObject = this.stateManager.contains(x, y, false);
            if (selectedObject) {
                if (curObject && curObject.index === selectedObject.index) {
                    selectedObject = null;
                    return;
                }
                curObject = selectedObject;
                selectedObject = null;
                if (curObject.state.stacks[0].event === 'text') {
                    canvasTextArea(this.canvas.parentNode, curObject.state.stacks[0].arg[0], () => {
                        // Sketch.text.scale.call(_this, curObject.state.stacks[0].arg[0]);
                        this.stateManager.valid = false;
                        Sketch.redraw.call(this);
                        this.stateManager.clearState();
                    });
                } else {
                    shapeEditorInstance = new CanvasShapeEditor(this, curObject.state, () => {
                        this.stateManager.valid = false;
                        Sketch.redraw.call(this);
                        this.setClips();
                    });
                    shapeEditorInstance.setClips();
                }
            }
        },
        move: function (x, y, px, py) {
            if (shapeEditorInstance) {
                shapeEditorInstance.onResize(x, y, px, py);
            }
        },
        end: () => {
            this.canvas.style.cursor = 'auto';
        },
        onStateChange: function () {
            shapeEditorInstance = false;
            curObject = null;
        }
    });
}

/**
 * img: String,
 * width: number,
 * height: number,
 * x: number,
 * y: number
 * dragable: false
 */
Sketch.prototype.addImage = function (definition) {
    definition.w = definition.w || this.options.width;
    definition.h = definition.h || this.options.height;
    Sketch.image.call(this, definition, true);
};

/**
 * text: string;
 * x: number;
 * y: number;
 * width?:number,
 * type?: string;
 * fontSize: string;
 * fontFamily: string;
 * style: object;
 * gradient: Array<gradients>;
 */
Sketch.prototype.addText = function (definition) {
    var options = Object.assign({
        fontSize: 40,
        fontFamily: 'serif'
    }, definition);
    var isActiveModal = false;

    this.stateManager.setDrawingState('text', {
        down: (x, y) => {
            if (!isActiveModal) {
                isActiveModal = true;
                options.x = x;
                options.y = y;
                canvasTextArea(this.canvas.parentNode, options, () => {
                    if (options.text) {
                        this.stateManager.addState(options.x, options.y, true);
                        Sketch.text.apply(this, [options, true]);
                        this.stateManager.endState(options.x + options.textWidth, options.y);
                    }
                    isActiveModal = false;
                });
            }
        },
        move: function () { },
        end: function () { }
    });
};

/**
 * position:'T' | 'B' | TB
 */
Sketch.prototype.drawArrow = function (arrowPosition) {
    var ax, ay;
    /**
     * 
     * @param {*} x 
     * @param {*} y 
     * @param {*} color 
     * @param {*} push 
     */
    var draw = (x, y, color, push) => {
        this.stateManager.valid = false;
        Sketch.redraw.call(this);
        Sketch.drawArrow.apply(this, [{
            points: [{
                x: ax,
                y: ay,
                y2: y,
                x2: x
            }],
            lineWidth: this.lineWidth,
            color: color,
            position: arrowPosition
        }, push]);
    };

    if (!arrowPosition) {
        this.stateManager.destroyDrawingState();
        return;
    }


    this.stateManager.setDrawingState('arrow', {
        down: (x, y) => {
            ax = x;
            ay = y;
            this.stateManager.addState(x, y, true);
        },
        move: function (x, y) {
            draw(x, y, 'darkred', false);
        },
        end: (x, y) => {
            draw(x, y, this.getStyle(false), true);
            this.stateManager.endState(x, y);
        }
    });
};

/**
 * type of circle;
 * f = full
 * h = half
 * e = eclipse
 */
Sketch.prototype.drawCircle = function (type, shape) {
    var ax, ay;
    shape = shape || 'f';
    type = type || 'stroke';

    /**
     * 
     * @param {*} x 
     * @param {*} y 
     * @param {*} color 
     * @param {*} push 
     */
    var draw = (x, y, color, push) => {
        this.stateManager.valid = false;
        Sketch.redraw.call(this);
        var radius = Math.sqrt(Math.pow(ax - x, 2) + Math.pow(ay - y, 2));
        var elas = 2 * Math.PI;
        /**
         * set shape
         */
        if (shape === 'h') {
            elas = Math.PI;
        }

        Sketch.arc.apply(this, [{
            x: ax,
            y: ay,
            s: 0,
            e: elas,
            r: radius,
            lineWidth: this.lineWidth,
            type: type,
            color: color
        }, push]);
    };

    this.stateManager.setDrawingState('circle', {
        down: (x, y) => {
            ax = x;
            ay = y;
            this.stateManager.addState(x, y, true);
        },
        move: function (x, y) {
            draw(x, y, 'darkred', false);
        },
        end: (x, y) => {
            draw(x, y, this.getStyle(false), true);
            this.stateManager.endState();
        }
    });
};

Sketch.prototype.drawRect = function (type) {
    var rx, ry;
    /**
     * 
     * @param {*} x 
     * @param {*} y 
     * @param {*} color 
     * @param {*} push 
     */
    var draw = (x, y, color, push) => {
        this.stateManager.valid = false;
        Sketch.redraw.call(this);
        Sketch.rect.apply(this, [{
            x: rx,
            y: ry,
            w: (x - rx),
            h: (y - ry),
            lineWidth: this.lineWidth,
            type: type,
            color: color
        }, push]);
    };

    this.stateManager.setDrawingState('rect', {
        down: (x, y) => {
            this.stateManager.addState(x, y, true);
            rx = x;
            ry = y;
        },
        move: function (x, y) {
            draw(x, y, 'darkred', false);
        },
        end: (x, y) => {
            draw(x, y, this.getStyle(false), true);
            this.stateManager.endState(x, y);
        }
    });
};

Sketch.prototype.drawLine = function () {
    var _lx, _ly;
    this.stateManager.setDrawingState('line', {
        down: (x, y) => {
            this.stateManager.addState(x, y, true);
            _lx = x;
            _ly = y;
        },
        move: (x, y) => {
            this.stateManager.valid = false;
            Sketch.redraw.call(this);
            Sketch.drawLine.apply(this, [{
                points: [{
                    x: _lx,
                    y: _ly,
                    y2: y,
                    x2: x
                }],
                lineWidth: _this.lineWidth,
                color: 'darkred'
            }, false]);
        },
        end: (x, y) => {
            Sketch.drawLine.apply(this, [{
                points: [{
                    x: _lx,
                    y: _ly,
                    y2: y,
                    x2: x
                }],
                lineWidth: this.lineWidth,
                color: this.getStyle(false)
            }, true]);
            this.stateManager.endState(x, y);
        }
    });
};

Sketch.prototype.init = function (CB) {
    // trigger our callback
    (CB || function () { })();
    var eventHandler = SketchEvent(this);
    this.addEventListener(["mousedown", "touchstart", "touchmove", "mousemove", "mouseup", "mouseout", "touchend"], eventHandler, false);
    return this;
};

Sketch.prototype.addStyle = function (css) {
    // set the styles
    if (css) {
        for (var prop in css) {
            this.canvas.style[prop] = css[prop];
        }
    }

    return this;
};

Sketch.prototype.addEventListener = function (event, fn) {
    var addEvent = (evName) => {
        this.canvas.addEventListener(evName, fn);
    };

    if (typeof event === "object") {
        event.forEach(ev => addEvent(ev));
    } else {
        addEvent(event);
    }

    return this;
};

Sketch.prototype.getDataURL = function (CB, mimeType) {
    var dataURL = this.canvas.toDataURL(mimeType || "image/png");
    // trigger our callback
    (CB || function () { })(dataURL);
};

Sketch.prototype.interact = function () {
    return new interaction(this);
};

Sketch.prototype.colorPicker = function (definition) {
    Sketch.colorPicker.open(definition, this.canvas.parentNode, (colorObj) => {
        this.setColor(colorObj.rgb);
    });
};

Sketch.prototype.getImageData = function (x, y, w, h) {
    return this.ctx.getImageData(x, y, w, h);
};

Sketch.prototype.$on = function (evName, fn) {
    this._events[evName] = fn;
    return this;
};

Sketch.prototype.trigger = function (evName, arg) {
    if (this._events[evName]) {
        this._events[evName].call(this._events[evName], arg);
    }

    return this;
};