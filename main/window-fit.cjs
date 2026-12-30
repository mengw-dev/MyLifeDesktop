const caption = 30;
const clamp = (n, min, max) => Math.min(max, Math.max(n, min));

// Windows includes the non-client resize border in getBounds. Measure it at
// restore time, never assume its thickness or multiply by screen DPI ourselves.
function proportionalBounds(full, normal, client, work) {
  const dx = normal.width - client[0];
  // 年鉴顶栏已经占用整个客户区，只有登录页单独留出系统标题栏。
  const inset = full.inset ?? caption;
  const dy = normal.height - client[1] + inset;
  const available = full.height - inset;
  const low = Math.max(0.68, (620 - dx) / full.width, (445 - dy) / available);
  const high = Math.min(0.9, (work.width - dx) / full.width, (work.height - dy) / available);
  if (low > high) return null;
  const scale = clamp(client[0] / full.width, low, high);
  const width = Math.round(full.width * scale) + dx;
  const height = Math.round(available * scale) + dy;
  return {
    width,
    height,
    x: clamp(Math.round(normal.x + (normal.width - width) / 2), work.x, work.x + work.width - width),
    y: clamp(
      Math.round(normal.y + (normal.height - height) / 2),
      work.y,
      work.y + work.height - height,
    ),
  };
}
function attachFit(w, screen, title) {
  let full, proportional, timer, reference;
  let inset = caption;
  // The rendered viewport can differ from getContentSize by the frame inset
  // when maximized. Keep its real extent so page capacity survives restore.
  w.webContents.ipc.on('window-viewport', (_, width, height, integrated) => {
    const next = integrated === true ? 0 : caption;
    if (next !== inset) {
      reference = null;
      inset = next;
    }
    if (!w.isMaximized() || !full || !Number.isFinite(width) || !Number.isFinite(height)) return;
    const [cw, ch] = w.getContentSize();
    const zoom = w.webContents.getZoomFactor();
    if (Math.abs(width * zoom - cw) <= 24 && Math.abs(height * zoom - ch) <= 24)
      full = { width: width * zoom, height: height * zoom, zoom, inset };
  });
  function fit() {
    if (w.isDestroyed() || w.isMinimized()) return;
    const [width, height] = w.getContentSize();
    if (!width || height <= caption) return;
    const responsive =
      Math.round(100 * clamp(Math.min(width / 1216, (height - caption) / 704), 0.86, 1)) / 100;
    if (w.isMaximized()) {
      full = { width, height, zoom: responsive, inset };
      reference = null;
      proportional = null;
    }
    if (
      proportional &&
      (Math.abs(width - proportional.width) > 2 || Math.abs(height - proportional.height) > 2)
    )
      proportional = null;
    // 拖动对角线等比缩小时沿用同一版心。改变长宽比才重新排版。
    let zoom = proportional?.zoom ?? responsive;
    if (!w.isMaximized()) {
      const h = height - inset;
      const sameRatio = reference && Math.abs(h - (reference.height * width) / reference.width) <= 3;
      if (!proportional && sameRatio && width <= reference.width) {
        zoom = reference.zoom * Math.min(width / reference.width, h / reference.height);
      } else if (!sameRatio || width > reference.width || proportional) {
        reference = { width, height: h, zoom };
      }
    }
    if (Math.abs(w.webContents.getZoomFactor() - zoom) > 0.0001) w.webContents.setZoomFactor(zoom);
    w.webContents.send('window-scale', title, zoom, w.isMaximized());
  }
  function restore() {
    if (!full || w.isDestroyed() || w.isMaximized() || w.isMinimized() || w.isFullScreen()) return;
    const normal = w.getBounds();
    const work = screen.getDisplayMatching(normal).workArea;
    const bounds = proportionalBounds(full, normal, w.getContentSize(), work);
    if (!bounds) return fit();
    // Avoid accumulating a Windows frame rounding error on repeated restores.
    if (Math.abs(bounds.width - normal.width) > 3 || Math.abs(bounds.height - normal.height) > 3)
      w.setBounds(bounds);
    const [width, height] = w.getContentSize();
    proportional = {
      width,
      height,
      zoom:
        full.zoom * Math.min(width / full.width, (height - full.inset) / (full.height - full.inset)),
    };
    fit();
  }
  w.webContents.on('dom-ready', fit);
  w.on('maximize', fit);
  w.on('unmaximize', restore);
  w.on('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(fit, 60);
  });
  w.once('closed', () => clearTimeout(timer));
}
module.exports = { caption, attachFit, proportionalBounds };
