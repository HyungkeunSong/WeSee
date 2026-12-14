/**
 * GPT Vision API 호출 — 토스 캡처 한 장 분석
 */

import { openai } from './client';
import { GPT_CONFIG, TOSS_SCREEN_PROMPT } from '@/lib/prompts';
import type { RawTossScreen } from './normalize';

const TOSS_SCREEN_SCHEMA = {
  name: 'toss_screen',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['screenType', 'year', 'month', 'monthTotalShown', 'days', 'categories'],
    properties: {
      screenType: { type: 'string', enum: ['calendar', 'category', 'other'] },
      year: { type: ['integer', 'null'] },
      month: { type: ['integer', 'null'] },
      monthTotalShown: { type: ['integer', 'null'] },
      days: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['row', 'day', 'income', 'expense'],
          properties: {
            row: { type: 'integer' },
            day: { type: 'integer' },
            income: { type: 'integer' },
            expense: { type: 'integer' },
          },
        },
      },
      categories: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'amount'],
          properties: {
            name: { type: 'string' },
            amount: { type: 'integer' },
          },
        },
      },
    },
  },
};

/**
 * 캡처 한 장을 분석해 화면 종류와 값을 반환 (Structured Outputs로 JSON 스키마 강제)
 */
export async function analyzeTossScreen(imageUrl: string): Promise<RawTossScreen> {
  try {
    const response = await openai.chat.completions.create({
      ...GPT_CONFIG,
      response_format: { type: 'json_schema', json_schema: TOSS_SCREEN_SCHEMA },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: TOSS_SCREEN_PROMPT },
            // 작은 숫자를 읽어야 하므로 고해상도 처리
            { type: 'image_url', image_url: { url: imageUrl, detail: 'high' } },
          ],
        },
      ],
    });

    const message = response.choices[0].message;
    if (message.refusal) throw new Error(`모델이 응답을 거부했습니다: ${message.refusal}`);
    if (!message.content) throw new Error('GPT 응답이 비어있습니다.');

    const result = JSON.parse(message.content) as RawTossScreen;
    console.log('[VISION] 응답:', JSON.stringify(result));
    return result;
  } catch (error) {
    console.error('GPT Vision API 오류:', error);
    throw new Error(`이미지 분석 실패: ${error instanceof Error ? error.message : '알 수 없는 오류'}`);
  }
}
