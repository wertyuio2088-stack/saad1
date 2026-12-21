/**
 * حارس السرعة: التصدير يتم بزمن حقيقي (تسجيل Canvas)، فإذا كان الجهاز أبطأ من المطلوب يطلع الفيديو متقطعاً.
 * نقيس زمن رسم الإطار قبل التصدير ونخفّض الدقة/الفريمات تلقائياً بدل أن نسلّمك فيديو متقطع.
 */
export interface SafeSettings {
  quality: '720p' | '1080p';
  fps: 30 | 60;
  note?: string;
  slow?: boolean;
}

/** يقيس متوسط زمن رسم إطار (مللي ثانية) باستعمال دالة رسم تُنفَّذ n مرة */
export function measureMs(drawOnce: (i: number) => void, n = 6, flush?: () => void): number {
  // رسم Canvas مؤجّل: نقرأ بكسلاً بعد كل رسم لإجبار المتصفح على التنفيذ الفعلي فنقيس الزمن الحقيقي
  drawOnce(0);
  flush?.();
  const t0 = performance.now();
  for (let i = 1; i <= n; i++) {
    drawOnce(i);
    flush?.();
  }
  return (performance.now() - t0) / n;
}

export function pickSafeSettings(quality: '720p' | '1080p', fps: 30 | 60, msFor: (q: '720p' | '1080p') => number): SafeSettings {
  let q = quality;
  let f = fps;
  const notes: string[] = [];
  let ms = msFor(q);
  if (f === 60 && ms > 9) {
    f = 30;
    notes.push('60fps إلى 30fps');
  }
  if (q === '1080p' && ms > (1000 / f) * 0.55) {
    q = '720p';
    ms = msFor(q);
    notes.push('1080p إلى 720p');
  }
  const slow = ms > (1000 / f) * 0.85;
  return {
    quality: q,
    fps: f,
    slow,
    note: notes.length
      ? `خفّضنا الإعدادات تلقائياً (${notes.join('، ')}) لأن رسم الفيديو على هذا الجهاز بطيء، وذلك لضمان فيديو سلس غير متقطع.${slow ? ' الجهاز ما زال بطيئاً: جرّب Chrome على حاسوب أقوى.' : ''}`
      : slow
        ? 'تنبيه: هذا الجهاز بطيء بالرسم وقد يظهر تقطيع بالفيديو. جرّب Chrome على حاسوب أقوى.'
        : undefined,
  };
}
