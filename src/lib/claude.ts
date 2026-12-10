import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

const MedicineBagSchema = z.object({
  readable: z.boolean().describe('사진에서 약 정보를 읽을 수 있었는지'),
  hospital: z.string().describe('처방 병원 이름. 없으면 빈 문자열'),
  department: z.string().describe('진료과(예: 안과, 비뇨기과, 신경외과). 적혀 있지 않으면 약 종류로 추정하지 말고 빈 문자열'),
  pharmacy: z.string().describe('약국 이름. 없으면 빈 문자열'),
  prescribedDate: z.string().describe('조제/처방일 YYYY-MM-DD. 없으면 빈 문자열'),
  medications: z.array(
    z.object({
      name: z.string().describe('약 이름(제품명). 함량 포함, 예: 아모디핀정 5mg'),
      dosage: z.string().describe('1회 투약량, 예: 1정'),
      frequency: z.string().describe('복용 횟수, 예: 하루 3회'),
      timing: z.string().describe('복용 시기, 예: 아침·저녁 식후 30분'),
      days: z.string().describe('총 투약 일수, 예: 30일'),
      purpose: z.string().describe('약봉투에 적힌 효능/용도, 예: 혈압약'),
    }),
  ),
  notes: z.string().describe('주의사항이나 읽기 불확실한 부분'),
});

export type MedicineBagResult = z.infer<typeof MedicineBagSchema>;

const PROMPT = `이 사진은 한국 약국의 약봉투(또는 복약안내문/처방전)입니다.
적혀 있는 약 정보를 빠짐없이 읽어서 정리해 주세요.
- 약봉투에 적힌 글자 그대로 옮기고, 보이지 않는 정보는 추측하지 말고 빈 문자열로 두세요.
- 읽기 어렵거나 확실하지 않은 글자는 notes에 적어 주세요.
- 약 정보가 보이지 않는 사진이면 readable을 false로, medications를 빈 배열로 주세요.`;

/**
 * 약봉투 사진(base64 JPEG)을 Claude에게 보내 약 이름·용량·횟수를 뽑아냅니다.
 * 주의: 앱에서 API 키로 직접 호출하는 방식입니다. README의 "보안" 항목을 참고하세요.
 */
export async function extractMedicineBag(params: {
  apiKey: string;
  model: string;
  imageBase64: string;
}): Promise<MedicineBagResult> {
  const client = new Anthropic({
    apiKey: params.apiKey,
    // 모바일 앱에서 직접 호출하기 위한 옵션입니다(키가 기기에 노출됨).
    dangerouslyAllowBrowser: true,
  });

  const message = await client.beta.messages.parse({
    model: params.model,
    max_tokens: 16000,
    // 안전 필터가 요청을 거절하면 서버가 자동으로 다른 모델로 다시 시도합니다.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(MedicineBagSchema) },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: params.imageBase64 } },
          { type: 'text', text: PROMPT },
        ],
      },
    ],
  });

  if (message.stop_reason === 'refusal') {
    throw new Error('Claude가 이 사진의 분석을 거절했습니다. 다른 사진으로 시도해 주세요.');
  }
  if (message.stop_reason === 'max_tokens') {
    throw new Error('응답이 너무 길어 잘렸습니다. 약봉투 하나씩 찍어서 시도해 주세요.');
  }
  if (!message.parsed_output) {
    throw new Error('약 정보를 해석하지 못했습니다. 다시 시도해 주세요.');
  }
  return message.parsed_output;
}

export function describeClaudeError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'Claude API 키가 올바르지 않습니다. 설정 탭에서 확인해 주세요.';
  if (e instanceof Anthropic.PermissionDeniedError) return '이 API 키로는 해당 모델을 쓸 수 없습니다.';
  if (e instanceof Anthropic.RateLimitError) return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  if (e instanceof Anthropic.BadRequestError) return `요청 오류: ${e.message}`;
  if (e instanceof Anthropic.APIConnectionError) return '인터넷 연결을 확인해 주세요.';
  if (e instanceof Anthropic.APIError) return `Claude 서버 오류 (${e.status ?? '?'}): ${e.message}`;
  return e instanceof Error ? e.message : String(e);
}
