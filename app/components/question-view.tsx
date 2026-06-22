/**
 * QuestionView — 문항 렌더 컴포넌트
 * 유형별 표시(MCQ 선택지 / short_answer 서술형), 정답·해설·오답근거·검수 Badge를 처리한다.
 */

import { Badge } from '~/components/ui/badge';
import { Card, CardContent } from '~/components/ui/card';
import type { QuestionParsed } from '~/lib/material.server';

// ── 레이블 상수 ─────────────────────────────────────────────────────────────

export const QUESTION_TYPE_LABELS: Record<string, string> = {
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
  answer_not_unique: '⚠️ 정답 유일성 의심',
  passage_mutated: '⚠️ 원문 변형 의심',
  no_passage_evidence: '⚠️ 근거 불명확',
  missing_rubric: '⚠️ 채점 기준 미흡',
};

// ── 선택지 리스트 ─────────────────────────────────────────────────────────────

export function ChoiceList({
  choices,
  answer,
  showAnswer,
}: {
  choices: string[];
  answer: string;
  showAnswer: boolean;
}) {
  const choiceNums = ['①', '②', '③', '④', '⑤'];
  return (
    <ol className="space-y-1.5">
      {choices.map((choice, ci) => {
        const isAnswer = showAnswer && answer === String(ci + 1);
        return (
          <li
            key={ci}
            className={`flex items-start gap-2 rounded-md px-3 py-2 text-sm ${
              isAnswer
                ? 'bg-green-50 font-medium text-green-800 dark:bg-green-950 dark:text-green-200'
                : 'bg-muted/40'
            }`}
          >
            <span className="shrink-0 font-semibold">
              {choiceNums[ci] ?? `${ci + 1}`}
            </span>
            <span>{choice}</span>
          </li>
        );
      })}
    </ol>
  );
}

// ── 문항 카드 ─────────────────────────────────────────────────────────────────

export function QuestionView({
  q,
  index,
  showAnswer,
}: {
  q: QuestionParsed;
  index: number;
  showAnswer: boolean;
}) {
  const hasFlags = (q.reviewFlags?.length ?? 0) > 0;

  return (
    <Card className={hasFlags && showAnswer ? 'border-yellow-400' : ''}>
      <CardContent className="space-y-3 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {index + 1}
            </span>
            <Badge variant="outline" className="text-xs">
              {QUESTION_TYPE_LABELS[q.type] ?? q.type}
            </Badge>
            {q.format === 'short_answer' && (
              <Badge variant="secondary" className="text-xs">
                서술형
              </Badge>
            )}
          </div>
          {showAnswer && hasFlags && (
            <div className="flex flex-wrap gap-1">
              {q.reviewFlags?.map((flag) => (
                <Badge
                  key={flag}
                  variant="outline"
                  className="border-yellow-400 text-xs text-yellow-700"
                >
                  {FLAG_LABELS[flag] ?? flag}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* 발문 */}
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {q.prompt}
        </p>

        {/* 선택지 (MCQ) */}
        {q.choices && q.format === 'mcq' && (
          <ChoiceList
            choices={q.choices}
            answer={q.answer}
            showAnswer={showAnswer}
          />
        )}

        {/* 정답 & 해설 (강사 탭) */}
        {showAnswer && (
          <div className="space-y-2 rounded-lg bg-muted/50 p-3 text-sm">
            <p>
              <strong className="text-primary">정답:</strong>{' '}
              {q.format === 'mcq' ? `${q.answer}번` : ''}
              {q.format === 'short_answer' ? (
                <span className="mt-1 block whitespace-pre-wrap">
                  {q.answer}
                </span>
              ) : null}
            </p>
            <div>
              <p className="font-medium">해설 / 채점 기준</p>
              <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                {q.explanation}
              </p>
            </div>
            {q.rationale && Object.keys(q.rationale).length > 0 && (
              <div>
                <p className="font-medium">오답 근거</p>
                <ul className="mt-1 space-y-1">
                  {Object.entries(q.rationale).map(([num, reason]) => (
                    <li key={num} className="text-muted-foreground">
                      <strong>{num}번:</strong> {reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
