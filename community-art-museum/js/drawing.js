(() => {
  const canvas = document.getElementById("drawing-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const noteColorInput = document.getElementById("note-color");
  let inkColor = "#171717";
  let currentNoteColor = noteColorInput.value;
  const sizeChoices = [...document.querySelectorAll(".brush-size-choice")];
  const sizePopover = document.getElementById("tool-size-popover");
  const brushSizeOptions = document.getElementById("brush-size-options");
  const textSizeOptions = document.getElementById("text-size-options");
  const textSizeInput = document.getElementById("text-size");
  let brushSize = 2;


  const form = document.getElementById("submit-form");
  const tools = [...document.querySelectorAll("[data-tool]")];
  let tool = "brush", drawing = false, start = null, snapshot = null;
  let undoStack = [], redoStack = [];

  function blank() {
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = noteColorInput.value;
    ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  function saveState() {
    undoStack.push(ctx.getImageData(0,0,canvas.width,canvas.height));
    if (undoStack.length > 35) undoStack.shift();
    redoStack = [];
  }
  function restoreState(data) { ctx.putImageData(data,0,0); }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};
  }
  function style() {
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = inkColor; ctx.fillStyle = inkColor;
  }
  function selectTool(next) {
    tool = next;
    tools.forEach(b => b.classList.toggle("active", b.dataset.tool === tool));
    const showOptions = tool === "brush" || tool === "eraser" || tool === "text";
    sizePopover.hidden = !showOptions;
    brushSizeOptions.hidden = !(tool === "brush" || tool === "eraser");
    textSizeOptions.hidden = tool !== "text";
  }
  tools.forEach(b => b.addEventListener("click", () => selectTool(b.dataset.tool)));
  sizeChoices.forEach(button => button.addEventListener("click", () => {
    brushSize = Number(button.dataset.size);
    sizeChoices.forEach(choice => choice.classList.toggle("selected", choice === button));
  }));
  textSizeInput.addEventListener("change", () => {
    const value = Math.max(1, Math.min(100, Number(textSizeInput.value) || 28));
    textSizeInput.value = String(value);
  });
  document.querySelectorAll(".ink-swatch").forEach(b => b.addEventListener("click", () => {
    inkColor = b.dataset.ink;
    document.querySelectorAll(".ink-swatch").forEach(x => x.classList.toggle("selected", x === b));
  }));
  noteColorInput.addEventListener("input", () => {
    const image = ctx.getImageData(0,0,canvas.width,canvas.height);
    const data = image.data;
    const oldHex = currentNoteColor.slice(1), newHex = noteColorInput.value.slice(1);
    const oldRgb = [0,2,4].map(i => parseInt(oldHex.slice(i,i+2),16));
    const newRgb = [0,2,4].map(i => parseInt(newHex.slice(i,i+2),16));
    for (let i=0; i<data.length; i+=4) {
      if (data[i]===oldRgb[0] && data[i+1]===oldRgb[1] && data[i+2]===oldRgb[2]) {
        data[i]=newRgb[0]; data[i+1]=newRgb[1]; data[i+2]=newRgb[2];
      }
    }
    ctx.putImageData(image,0,0);
    currentNoteColor = noteColorInput.value;
    saveState();
  });
  document.getElementById("undo").addEventListener("click", undo);
  document.getElementById("redo").addEventListener("click", redo);
  document.getElementById("clear").addEventListener("click", () => {
    if (!confirm("Clear the whole canvas?")) return;
    saveState(); blank();
  });
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(ctx.getImageData(0,0,canvas.width,canvas.height));
    restoreState(undoStack.pop());
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(ctx.getImageData(0,0,canvas.width,canvas.height));
    restoreState(redoStack.pop());
  }
  function floodFill(x,y,fill) {
    const img = ctx.getImageData(0,0,canvas.width,canvas.height), d=img.data, w=img.width, h=img.height;
    const px=(Math.floor(y)*w+Math.floor(x))*4, target=[d[px],d[px+1],d[px+2],d[px+3]];
    const hex=fill.replace("#",""), rgb=[parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16),255];
    if (target.every((v,i)=>v===rgb[i])) return;
    const match=(p)=>d[p]===target[0]&&d[p+1]===target[1]&&d[p+2]===target[2]&&d[p+3]===target[3];
    const stack=[[Math.floor(x),Math.floor(y)]], seen=new Uint8Array(w*h);
    while(stack.length){
      const [sx,sy]=stack.pop();
      if(sx<0||sy<0||sx>=w||sy>=h) continue;
      const idx=sy*w+sx, p=idx*4;
      if(seen[idx]||!match(p)) continue;
      let left=sx,right=sx;
      while(left>0&&!seen[sy*w+left-1]&&match((sy*w+left-1)*4)) left--;
      while(right<w-1&&!seen[sy*w+right+1]&&match((sy*w+right+1)*4)) right++;
      for(let xx=left;xx<=right;xx++){
        const ii=sy*w+xx; seen[ii]=1; const q=ii*4;
        d[q]=rgb[0];d[q+1]=rgb[1];d[q+2]=rgb[2];d[q+3]=255;
        if(sy>0&&!seen[(sy-1)*w+xx]&&match(((sy-1)*w+xx)*4)) stack.push([xx,sy-1]);
        if(sy<h-1&&!seen[(sy+1)*w+xx]&&match(((sy+1)*w+xx)*4)) stack.push([xx,sy+1]);
      }
    }
    ctx.putImageData(img,0,0);
  }
  canvas.addEventListener("pointerdown", e => {
    e.preventDefault(); const p=point(e);
    if(tool==="fill"){saveState();floodFill(p.x,p.y,inkColor);return;}
    if(tool==="text"){ placeTextEditor(p); return; }
    saveState(); drawing=true;start=p;
    style();
    if(tool==="eraser") ctx.strokeStyle=noteColorInput.value;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+.1,p.y+.1);ctx.stroke();
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", e => {
    if(!drawing)return; const p=point(e);
    style();
    if(tool==="eraser") ctx.strokeStyle=noteColorInput.value;
    ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(p.x,p.y);ctx.stroke();start=p;
  });
  function finish(){if(!drawing)return;drawing=false;snapshot=null;}
  canvas.addEventListener("pointerup",finish);canvas.addEventListener("pointercancel",finish);canvas.addEventListener("pointerleave",e=>{if(e.buttons===0)finish();});
  document.addEventListener("keydown", e => {
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();undo();}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redo();}
    if(e.target.matches("input,textarea,select"))return;
    if(e.key.toLowerCase()==="b")selectTool("brush");
    if(e.key.toLowerCase()==="e")selectTool("eraser");
    if(e.key.toLowerCase()==="f")selectTool("fill");
    if(e.key.toLowerCase()==="t")selectTool("text");
  });
  selectTool("brush");

  function placeTextEditor(pointOnCanvas) {
    const old = document.getElementById("text-placement-editor");
    if (old) old.remove();
    const stage = document.getElementById("flip-stage");
    const canvasRect = canvas.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const scaleX = canvasRect.width / canvas.width;
    const scaleY = canvasRect.height / canvas.height;
    const fontSize = Math.max(1, Math.min(100, Number(textSizeInput.value) || 28));
    const editorWidth = Math.min(stageRect.width, Math.max(100, fontSize * 5));
    const editorHeight = Math.min(stageRect.height, Math.max(42, fontSize * 1.8));
    const text = document.createElement("textarea");
    text.className = "text-placement-input";
    text.rows = 1;
    text.placeholder = "Type your text";
    text.style.fontSize = `${fontSize}px`;
    text.style.color = inkColor;
    const editor = document.createElement("div");
    editor.id = "text-placement-editor";
    editor.className = "text-placement-editor";
    editor.style.width = `${editorWidth}px`;
    editor.style.height = `${editorHeight}px`;
    const requestedLeft = canvasRect.left - stageRect.left + pointOnCanvas.x * scaleX;
    const requestedTop = canvasRect.top - stageRect.top + pointOnCanvas.y * scaleY - fontSize;
    editor.style.left = `${Math.max(0, Math.min(stageRect.width - editorWidth, requestedLeft))}px`;
    editor.style.top = `${Math.max(0, Math.min(stageRect.height - editorHeight, requestedTop))}px`;
    editor.append(text);
    const move = document.createElement("button");
    move.type = "button"; move.className = "text-move-handle";
    move.setAttribute("aria-label", "Move text"); move.textContent = "↕";
    const wide = document.createElement("button");
    wide.type = "button"; wide.className = "text-wide-handle";
    wide.setAttribute("aria-label", "Stretch text horizontally");
    const tall = document.createElement("button");
    tall.type = "button"; tall.className = "text-tall-handle";
    tall.setAttribute("aria-label", "Stretch text vertically");
    editor.append(move, wide, tall);
    stage.append(editor);
    text.focus();
    let sx = 1, sy = 1, drag = null;
    function down(e, mode) {
      e.preventDefault();
      e.stopPropagation();
      drag = {mode, x:e.clientX, y:e.clientY, left:editor.offsetLeft, top:editor.offsetTop, width:editor.offsetWidth, height:editor.offsetHeight};
      document.addEventListener("pointermove", moving);
      document.addEventListener("pointerup", up, {once:true});
    }
    function moving(e) {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (drag.mode === "move") {
        const left = Math.max(0, Math.min(stage.clientWidth - editor.offsetWidth, drag.left + dx));
        const top = Math.max(0, Math.min(stage.clientHeight - editor.offsetHeight, drag.top + dy));
        editor.style.left = `${left}px`;
        editor.style.top = `${top}px`;
      }
      if (drag.mode === "wide") {
        const width = Math.max(70, Math.min(stage.clientWidth - drag.left, drag.width + dx));
        editor.style.width = `${width}px`;
        sx = Math.max(.25, Math.min(5, width / drag.width));
      }
      if (drag.mode === "tall") {
        const height = Math.max(32, Math.min(stage.clientHeight - drag.top, drag.height + dy));
        editor.style.height = `${height}px`;
        sy = Math.max(.25, Math.min(5, height / drag.height));
      }
      text.style.transform = `scale(${sx},${sy})`;
    }
    function up() { drag = null; document.removeEventListener("pointermove", moving); }
    move.addEventListener("pointerdown", e => down(e, "move"));
    wide.addEventListener("pointerdown", e => down(e, "wide"));
    tall.addEventListener("pointerdown", e => down(e, "tall"));
    text.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); commit(); }
      if (e.key === "Escape") editor.remove();
    });
    function commit() {
      const value = text.value.trim();
      if (!value) { editor.remove(); return; }
      saveState();
      const editorRect = editor.getBoundingClientRect();
      const currentCanvasRect = canvas.getBoundingClientRect();
      const pxPerCanvasX = canvas.width / currentCanvasRect.width;
      const pxPerCanvasY = canvas.height / currentCanvasRect.height;
      const left = editorRect.left - currentCanvasRect.left;
      const top = editorRect.top - currentCanvasRect.top;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, canvas.height);
      ctx.clip();
      ctx.fillStyle = inkColor;
      ctx.font = `${fontSize}px Trebuchet MS, Arial, sans-serif`;
      ctx.textBaseline = "alphabetic";
      ctx.translate((left + 5 * sx) * pxPerCanvasX, (top + (3 + fontSize * 0.9) * sy) * pxPerCanvasY);
      ctx.scale(sx * pxPerCanvasX, sy * pxPerCanvasY);
      ctx.fillText(value, 0, 0);
      ctx.restore();
      editor.remove();
    }
    const done = document.createElement("button");
    done.type = "button"; done.className = "text-done-button";
    done.textContent = "Place";
    editor.append(done);
    done.addEventListener("click", commit);
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const username=document.getElementById("username").value.trim();
    if(!username) { document.getElementById("username").focus(); return; }
    const image=canvas.toDataURL("image/png");
    try {
      await Museum.saveArtwork({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),username,image,createdAt:new Date().toISOString()});
      blank();currentNoteColor=noteColorInput.value;undoStack=[];redoStack=[];saveState();
      document.getElementById("username").value="";
      if (window.MuseumNavigate) window.MuseumNavigate.toMuseum();
    } catch(err) {
      console.error(err);
      alert("Couldn't publish this note. Check your internet connection and Supabase setup, then try again.");
    }
  });
  blank(); saveState();
})();