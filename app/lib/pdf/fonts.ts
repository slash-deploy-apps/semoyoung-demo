/**
 * PDF 렌더링에 사용할 한글 폰트를 등록한다.
 * @react-pdf/renderer의 Font.register를 래핑한다.
 *
 * NanumGothic 폰트 파일은 public/ 디렉토리에 위치한다.
 * process.cwd()를 기준으로 해석하므로 개발/프로덕션 모두 호환된다.
 */

import path from 'node:path';

let registered = false;

/**
 * NanumGothic 폰트를 등록한다 (중복 등록 방지).
 * @react-pdf/renderer의 Font는 동적 import 컨텍스트에서 받아야 한다.
 */
export function registerKoreanFont(Font: { register: (opts: { family: string; src: string }) => void }): void {
  if (registered) return;
  try {
    const fontPath = path.resolve(process.cwd(), 'public/NanumGothic-Regular.ttf');
    Font.register({ family: 'NanumGothic', src: fontPath });
    registered = true;
  } catch (err) {
    console.warn('[PDF] NanumGothic 폰트 등록 실패, 기본 폰트로 fallback:', err);
  }
}

/** 폰트 상태를 초기화한다 (테스트 전용). */
export function _resetFontRegistration(): void {
  registered = false;
}
