/** A moment as the day it fell on here: 29.12.2026. */
export const formatDay = (moment: string | Date) =>
  new Date(moment)
    .toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
    .replaceAll('/', '.');
