/**
 * 
 * @param {*} sketchInstance 
 * @param {*} state 
 */
function CanvasShapeEditor(sketchInstance, state, redraw) {
    this.sketchInstance = sketchInstance;
    this.boxSize = 10;
    this.definition = state.stacks[0].arg[0];
    this.isCircle = state.stacks[0].event === "arc";
    this.state = state;
    this.clipStyles = ['nw-resize', 'n-resize', 'ne-resize', 'w-resize', 'e-resize', 'sw-resize', 's-resize', 'se-resize'];
    this.redraw = redraw || function(){};

    this.resizers = {
        arc: function (x, y, px, py) {
            this.definition.r = Math.sqrt(Math.pow(px - x, 2) + Math.pow(py - y, 2))
        },
        rect: function (x, y, px, py) {
            var selectedClip = this.getSelectedClip(x, y, true);
            switch (selectedClip) {
                case 0:
                    this.definition.x = x;
                    this.definition.y = y;
                    this.definition.w += px - x;
                    this.definition.h += py - y;
                    break;
                case 1:
                    this.definition.y = y;
                    this.definition.h += py - y;
                    break;
                case 2:
                    this.definition.y = y;
                    this.definition.w = x - px;
                    this.definition.h += py - y;
                    break;
                case 3:
                    this.definition.x = x;
                    this.definition.w += px - x;
                    break;
                case 4:
                    this.definition.w = x - px;
                    break;
                case 5:
                    this.definition.x = x;
                    this.definition.w += px - x;
                    this.definition.h = y - py;
                    break;
                case 6:
                    this.definition.h = y - py;
                    break;
                case 7:
                    this.definition.w = x - px;
                    this.definition.h = y - py;
                    break;
            }
        },
        image: function (x, y, px, py) {
            this.rect(x, y, px, py)
        }
    };
}

/**
 * Shape Resizer
 */
CanvasShapeEditor.prototype.onResize = function (x, y) {
    if (0 <= selectedClip) {
        this.resizers[this.state.stacks[0].event](x, y, this.definition.x, this.definition.y);
        // trigger redraw
        this.redraw();
    }
};

CanvasShapeEditor.prototype.setClips = function () {
    this.clips = [];
    if (this.isCircle) {
        var inc = 360 / 8;
        for (var i = 0; i <= 7; i++) {
            var clip = this.circleClip(this.definition.x, this.definition.y, this.definition.r, inc * i, 1);
            clip.r = 5;
            this.clips.push(clip);
        }
    } else {
        var hDiff = (this.state.endY - this.state.startY),
            wDiff = (this.state.endX - this.state.startX),
            half = this.boxSize / 2;
        // top clips
        this.clips.push({
            x: this.state.startX - half,
            y: this.state.startY - half,
            w: this.boxSize,
            h: this.boxSize
        });

        this.clips.push({
            x: (this.state.startX + (wDiff / 2) - half),
            y: this.state.startY - half,
            w: this.boxSize,
            h: this.boxSize
        });

        this.clips.push({
            x: (this.state.startX + wDiff - half),
            y: this.state.startY - half,
            w: this.boxSize,
            h: this.boxSize
        });

        // middle L/R clip
        this.clips.push({
            x: (this.state.startX - half),
            y: this.state.startY + (hDiff / 2) - half,
            w: this.boxSize,
            h: this.boxSize
        });

        this.clips.push({
            x: this.state.endX - half,
            y: this.state.endY - (hDiff / 2) - half,
            w: this.boxSize,
            h: this.boxSize
        });

        // Bottom Clips

        this.clips.push({
            x: (this.state.startX - half),
            y: this.state.startY + hDiff - half,
            w: this.boxSize,
            h: this.boxSize
        });

        this.clips.push({
            x: this.state.endX - (wDiff / 2) - half,
            y: this.state.endY - half,
            w: this.boxSize,
            h: this.boxSize
        });

        this.clips.push({
            x: this.state.endX - half,
            y: this.state.endY - half,
            w: this.boxSize,
            h: this.boxSize
        });
    }


    this.sketchInstance.ctx.fillStyle = 'darkred';
    this.clips.forEach(function (clip) {
        if (isCircle) {
            this.sketchInstance.ctx.beginPath();
            this.sketchInstance.ctx.arc(clip.x, clip.y, clip.r, 0, 2 * Math.PI);
            this.sketchInstance.ctx.fill();
        } else {
            this.sketchInstance.ctx.fillRect(clip.x, clip.y, clip.w, clip.h);
        }
    });
};

CanvasShapeEditor.prototype.getSelectedClip = function (x, y, setCursor) {
    var selectedClip = -1;
    this.clips.forEach(function (clip, idx) {
        // we dont need to use the ghost context because
        // selection handles will always be rectangles
        if (this.isCircle) {
            var dx = clip.x - x;
            var dy = clip.y - y;
            // test if the mouse is inside this circle
            if (dx * dx + dy * dy < clip.r * clip.r) {
                selectedClip = idx;
            }
        } else {
            if (x >= clip.x && x <= clip.x + clip.h &&
                y >= clip.y && y <= clip.y + clip.w) {
                selectedClip = idx;
            }
        }
    });

    /**
     * set the cursor type
     */
    if (setCursor && 0 <= selectedClip) {
        this.sketchInstance.canvas.style.cursor = this.clipStyles[selectedClip];
    }

    return selectedClip;
}

CanvasShapeEditor.prototype.circleClip = function (x, y, r, angle, distance) {
    return {
        x: (x + r * Math.cos(-angle * Math.PI / 180) * distance),
        y: (y + r * Math.sin(-angle * Math.PI / 180) * distance)
    };
}