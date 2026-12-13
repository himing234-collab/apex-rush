const icons={
 volume:'<path d="M11 4.5 6 9H3v6h3l5 4.5zM15 8a5.5 5.5 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/>',
 off:'<path d="M11 4.5 6 9H3v6h3l5 4.5zM16 10l5 5m0-5-5 5"/>',
 gear:'<path d="M9.6 4.1 10.3 2h3.4l.7 2.1 2.2 1.2 2.1-.4 1.8 3-1.4 1.8v4.2l1.4 2.1-1.8 3.1-2.3-.4-2 1-.7 2.3h-3.4l-.7-2.3-2-1-2.3.4L3.5 16l1.4-2.1V9.7L3.5 8l1.8-3.1 2.1.4z"/><circle cx="12" cy="12" r="3.5"/>',
 max:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 min:'<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
 car:'<path d="m3 11 2-5q.4-1 2-1h10q1.6 0 2 1l2 5 1 2v5H2v-5zM2 10h20M4 18v2h2v-2m12 0v2h2v-2M5 14h2m10 0h2"/>',
 flag:'<path stroke-width="2.2" d="M4 22V3m0 1h16v12H4"/><path stroke="none" fill="currentColor" d="M4 4h4v4H4zm8 0h4v4h-4zM8 8h4v4H8zm8 0h4v4h-4zM4 12h4v4H4zm8 0h4v4h-4z"/>',
 pad:'<path d="M8 6h8q3.8-.4 5 5l1.1 5.3q.4 4.6-3.7 2.2L15.5 16h-7l-2.9 2.5q-4.1 2.4-3.7-2.2L3 11q1.2-5.4 5-5zm-2 5.5h4m-2-2v4m7-1h.18M18 10h.18"/>',
 pin:'<path d="M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 play:'<path d="M6 4 20 12 6 20Z" fill="currentColor" stroke="none"/>',
 pause:'<path d="M8 5v14M16 5v14" stroke-width="4" stroke-linecap="butt"/>',
 left:'<path d="m15 5-7 7 7 7" stroke-width="2.4"/>',right:'<path d="m9 5 7 7-7 7" stroke-width="2.4"/>',
 close:'<path d="m6 6 12 12m0-12L6 18"/>',
 rush:'<path d="M0 4h5l6 8-6 8H0l6-8z" fill="currentColor" stroke="none" opacity=".32"/><path d="M7 4h5l6 8-6 8H7l6-8z" fill="currentColor" stroke="none" opacity=".64"/><path d="M14 4h5l6 8-6 8h-5l6-8z" fill="currentColor" stroke="none"/>',
 check:'<path d="m4 12 5 5 11-11"/>',
 move:'<path d="M9 5v14M15 5v14m-9-4-3-3 3-3m12 6 3-3-3-3"/>',
 camera:'<path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="4"/>',
 bolt:'<path fill="currentColor" d="M12 2h7l-5 8h5L7 22l3-9H5z"/>'
}
export const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[name]+'</svg>'
export function drawIcons(){document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon))}
