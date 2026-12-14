/**
 * GPT Vision API용 프롬프트·설정
 */

export { TOSS_SCREEN_PROMPT } from './toss-screen-prompt';

/**
 * GPT 모델 설정 (OPENAI_VISION_MODEL 환경변수로 교체 가능)
 */
export const GPT_MODEL = process.env.OPENAI_VISION_MODEL || 'gpt-5.4-mini';

/**
 * API 호출 기본 설정 (응답 형식은 vision.ts에서 JSON 스키마로 지정)
 */
export const GPT_CONFIG = {
  model: GPT_MODEL,
  max_completion_tokens: 8192,
};
