/**
 * PDF 리소스 라우트 — /sets/:id/pdf?variant=student|teacher
 *
 * 학생용: 지문 + 학습자료 + 문제지(발문·선지, 정답·해설 없음)
 * 강사용: 학생용 + 정답·해설·오답근거 + 검수플래그
 *
 * 모든 PDF 생성 로직은 loader() 안에서 동적 import로 처리하여
 * 클라이언트 번들에 node:path 등이 포함되지 않도록 한다.
 */

import { type LoaderFunctionArgs } from 'react-router';

import { requireUser } from '~/lib/auth-guard.server';
import {
  getMaterialSet,
  getStudyItems,
  getQuestions,
  type SetRow,
  type StudyItemParsed,
  type QuestionParsed,
} from '~/lib/material.server';

// ── 상수 (서버·클라이언트 공통) ───────────────────────────────────────────────

export const CIRCLE_NUMS = ['①', '②', '③', '④', '⑤'];

export const Q_TYPE_LABELS: Record<string, string> = {
  blank: '빈칸 추론',
  theme: '주제 찾기',
  title: '제목 찾기',
  gist: '요지 찾기',
  grammar: '어법 선택',
  ordering: '순서 배열',
  insertion: '문장 삽입',
  match: '내용 일치',
  mismatch: '내용 불일치',
  writing: '서술형 조건 영작',
};

export const FLAG_LABELS: Record<string, string> = {
  answer_not_unique: '⚠ 정답 유일성 의심',
  passage_mutated: '⚠ 원문 변형 의심',
  no_passage_evidence: '⚠ 근거 불명확',
  missing_rubric: '⚠ 채점 기준 미흡',
};

export const DIFF_LABELS: Record<string, string> = {
  basic: '기본',
  standard: '표준',
  advanced: '심화',
};

// ── 타입 (material.server에서 재내보내기) ────────────────────────────────────

export type {
  SetRow,
  StudyItemParsed,
  QuestionParsed,
} from '~/lib/material.server';

// ── PDF 생성 함수 (서버 전용, 동적 import 사용) ────────────────────────────────

async function buildPdf(
  set: SetRow,
  studyItems: StudyItemParsed[],
  questions: QuestionParsed[],
  variant: 'student' | 'teacher',
): Promise<Buffer> {
  // 동적 import — 클라이언트 번들에서 제외됨
  const { renderToBuffer, Document, Page, View, Text, Font, StyleSheet } =
    await import('@react-pdf/renderer');
  const { default: path } = await import('node:path');

  // 폰트 등록 (중복 등록 방지) — process.cwd()를 사용해 개발/프로덕션 모두 호환
  try {
    const fontPath = path.resolve(
      process.cwd(),
      'public/NanumGothic-Regular.ttf',
    );
    Font.register({ family: 'NanumGothic', src: fontPath });
  } catch {
    // 폰트 등록 실패 시 기본 폰트로 fallback
  }

  const s = StyleSheet.create({
    page: {
      fontFamily: 'NanumGothic',
      fontSize: 10,
      padding: 40,
      color: '#111',
      lineHeight: 1.6,
    },
    title: { fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
    meta: { fontSize: 9, color: '#666', marginBottom: 12 },
    sectionHeader: {
      fontSize: 12,
      fontWeight: 'bold',
      borderBottomWidth: 1,
      borderBottomColor: '#ccc',
      paddingBottom: 4,
      marginBottom: 8,
      marginTop: 16,
    },
    passage: {
      fontSize: 10,
      lineHeight: 1.8,
      color: '#222',
      marginBottom: 12,
      backgroundColor: '#f9f9f9',
      padding: 10,
    },
    vocabRow: { flexDirection: 'row', marginBottom: 4 },
    vocabWord: { width: 100, fontWeight: 'bold' },
    vocabMeaning: { flex: 1, color: '#444' },
    transRow: { marginBottom: 6 },
    transEn: { fontWeight: 'bold' },
    transKo: { color: '#555', marginLeft: 8 },
    qBox: {
      marginBottom: 14,
      padding: 10,
      backgroundColor: '#fafafa',
      borderLeftWidth: 3,
      borderLeftColor: '#4f46e5',
    },
    qHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
    qNum: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: '#4f46e5',
      color: '#fff',
      textAlign: 'center',
      fontSize: 10,
      fontWeight: 'bold',
      paddingTop: 4,
      marginRight: 6,
    },
    qType: { fontSize: 9, color: '#888' },
    qPrompt: { fontSize: 10, marginBottom: 6, lineHeight: 1.7 },
    choiceRow: {
      flexDirection: 'row',
      marginBottom: 3,
      alignItems: 'flex-start',
    },
    choiceNum: { width: 18, fontWeight: 'bold', color: '#444' },
    choiceText: { flex: 1 },
    answerBox: { marginTop: 8, padding: 8, backgroundColor: '#e8f5e9' },
    answerLabel: { fontWeight: 'bold', color: '#2e7d32', marginBottom: 2 },
    explanationLabel: { fontWeight: 'bold', marginTop: 6, marginBottom: 2 },
    flagBox: { marginTop: 4, padding: 4, backgroundColor: '#fffde7' },
    flagText: { color: '#f57f17', fontSize: 9 },
    themeBox: { marginBottom: 10, padding: 8, backgroundColor: '#f3f4f6' },
    label: { fontWeight: 'bold' },
  });

  const isTeacher = variant === 'teacher';
  const vocabItems = studyItems.filter((i) => i.kind === 'vocab');
  const translationItems = studyItems.filter((i) => i.kind === 'translation');
  const themeItem = studyItems.find((i) => i.kind === 'theme');
  const summaryItem = studyItems.find((i) => i.kind === 'summary');

  const docElement = (
    <Document
      title={set.title}
      author="세모영 AI"
      subject={isTeacher ? '강사용 해설지' : '학생용 문제지'}
    >
      <Page style={s.page} size="A4">
        <Text style={s.title}>{set.title}</Text>
        <Text style={s.meta}>
          {`세모영 AI | ${isTeacher ? '강사용 해설지' : '학생용 문제지'} | 난이도: ${DIFF_LABELS[set.difficulty] ?? set.difficulty}${set.sourceLabel ? ` | 출처: ${set.sourceLabel}` : ''}`}
        </Text>

        <Text style={s.sectionHeader}>원문 지문</Text>
        <Text style={s.passage}>{set.passage}</Text>

        {/* 학습자료는 강사용(teacher)에서만 포함 — 학생용 PDF에는 발문·보기만 포함 */}
        {isTeacher && set.includeStudy && studyItems.length > 0 && (
          <>
            {(themeItem ?? summaryItem) ? (
              <>
                <Text style={s.sectionHeader}>주제 · 요지 · 요약</Text>
                {themeItem ? (
                  <View style={s.themeBox}>
                    <Text>
                      <Text style={s.label}>{'주제: '}</Text>
                      {String(
                        (themeItem.payload as Record<string, string>)[
                          'topic'
                        ] ?? '',
                      )}
                    </Text>
                    <Text>
                      <Text style={s.label}>{'요지: '}</Text>
                      {String(
                        (themeItem.payload as Record<string, string>)['gist'] ??
                          '',
                      )}
                    </Text>
                  </View>
                ) : null}
                {summaryItem ? (
                  <View style={s.themeBox}>
                    <Text>
                      <Text style={s.label}>{'한 문장 요약: '}</Text>
                      {String(
                        (summaryItem.payload as Record<string, string>)[
                          'summary'
                        ] ?? '',
                      )}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : null}

            {vocabItems.length > 0 ? (
              <>
                <Text style={s.sectionHeader}>핵심 어휘</Text>
                {vocabItems.map((item, i) => {
                  const p = item.payload as Record<string, string>;
                  return (
                    <View key={i} style={s.vocabRow}>
                      <Text style={s.vocabWord}>
                        {p['word'] ?? ''}
                        {p['pos'] ? ` (${p['pos']})` : ''}
                      </Text>
                      <Text style={s.vocabMeaning}>{p['meaning'] ?? ''}</Text>
                    </View>
                  );
                })}
              </>
            ) : null}

            {translationItems.length > 0 ? (
              <>
                <Text style={s.sectionHeader}>문장별 직독직해</Text>
                {translationItems.map((item, i) => {
                  const p = item.payload as Record<string, string>;
                  return (
                    <View key={i} style={s.transRow}>
                      <Text style={s.transEn}>{p['sentence'] ?? ''}</Text>
                      <Text style={s.transKo}>{p['translation'] ?? ''}</Text>
                    </View>
                  );
                })}
              </>
            ) : null}
          </>
        )}

        <Text style={s.sectionHeader}>{isTeacher ? '문항 해설' : '문항'}</Text>
        {questions.map((q, i) => (
          <View key={q.id} style={s.qBox}>
            <View style={s.qHeader}>
              <Text style={s.qNum}>{String(i + 1)}</Text>
              <Text style={s.qType}>
                {Q_TYPE_LABELS[q.type] ?? q.type}
                {q.format === 'short_answer' ? ' (서술형)' : ''}
              </Text>
            </View>
            <Text style={s.qPrompt}>{q.prompt}</Text>

            {q.choices
              ? q.choices.map((choice, ci) => (
                  <View key={ci} style={s.choiceRow}>
                    <Text style={s.choiceNum}>
                      {CIRCLE_NUMS[ci] ?? String(ci + 1)}
                    </Text>
                    <Text style={s.choiceText}>{choice}</Text>
                  </View>
                ))
              : null}

            {isTeacher ? (
              <View style={s.answerBox}>
                <Text style={s.answerLabel}>
                  {q.format === 'mcq'
                    ? `정답: ${q.answer}번 (${CIRCLE_NUMS[parseInt(q.answer, 10) - 1] ?? q.answer})`
                    : '정답 (모범답안)'}
                </Text>
                {q.format === 'short_answer' ? <Text>{q.answer}</Text> : null}
                <Text style={s.explanationLabel}>해설 / 채점 기준</Text>
                <Text>{q.explanation}</Text>
                {q.rationale && Object.keys(q.rationale).length > 0 ? (
                  <>
                    <Text style={s.explanationLabel}>오답 근거</Text>
                    {Object.entries(q.rationale).map(([num, reason]) => (
                      <Text key={num}>{`${num}번: ${reason}`}</Text>
                    ))}
                  </>
                ) : null}
                {q.reviewFlags.length > 0 ? (
                  <View style={s.flagBox}>
                    {q.reviewFlags.map((flag) => (
                      <Text key={flag} style={s.flagText}>
                        {FLAG_LABELS[flag] ?? flag}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ))}
      </Page>
    </Document>
  );

  // docElement is produced via JSX from dynamically-imported components, so its
  // static type is inferred as any. We use the `as unknown as` pattern to safely
  // bridge to the concrete ReactElement type that renderToBuffer expects.
  type PDFRootElement = Parameters<typeof renderToBuffer>[0];
  return renderToBuffer(docElement as unknown as PDFRootElement);
}

// ── Loader ──────────────────────────────────────────────────────────────────

export async function loader({ request, params }: LoaderFunctionArgs) {
  const session = await requireUser(request);

  const setId = params.id;
  if (!setId) {
    return new Response('Not Found', { status: 404 });
  }

  const url = new URL(request.url);
  const variant = (url.searchParams.get('variant') ?? 'student') as
    | 'student'
    | 'teacher';

  const set = await getMaterialSet(setId, session.user.id);

  if (!set) {
    return new Response('Not Found', { status: 404 });
  }

  const [parsedStudyItems, parsedQuestions] = await Promise.all([
    getStudyItems(setId),
    getQuestions(setId),
  ]);

  const pdfBuffer = await buildPdf(
    set,
    parsedStudyItems,
    parsedQuestions,
    variant,
  );

  // 파일명: 세모영_{title}_{student|teacher}.pdf (spec D5)
  const safeTitle = set.title
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .substring(0, 80);
  const fileName = `세모영_${safeTitle}_${variant === 'teacher' ? 'teacher' : 'student'}.pdf`;
  const encodedName = encodeURIComponent(fileName);

  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${encodedName}"; filename*=UTF-8''${encodedName}`,
    },
  });
}
