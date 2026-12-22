import { invoke } from '@tauri-apps/api/core';
import { CloudAiConfig, CloudAiProvider } from '../types/transfer';
import { detectPiiInQuery } from './jevClient';
import { isTauriEnvironment } from './nativeBridge';

export const CLOUD_AI_PROVIDERS: {
  id: CloudAiProvider;
  label: string;
  company: string;
  /** 목록에 있으면 처음에 골라 둘 모델 */
  preferredModel?: string;
}[] = [
  { id: 'anthropic', label: 'Claude', company: 'Anthropic', preferredModel: 'claude-opus-5-6' },
  { id: 'openai', label: 'ChatGPT', company: 'OpenAI' },
  { id: 'gemini', label: 'Gemini', company: 'Google' },
];

export const DEFAULT_CLOUD_AI_CONFIG: CloudAiConfig = {
  provider: 'anthropic',
  models: {},
  consented: false,
};

export function parseCloudAiConfig(raw?: Partial<CloudAiConfig>): CloudAiConfig {
  const provider = CLOUD_AI_PROVIDERS.find((p) => p.id === raw?.provider)?.id;
  return {
    provider: provider ?? DEFAULT_CLOUD_AI_CONFIG.provider,
    models: raw?.models && typeof raw.models === 'object' ? raw.models : {},
    consented: raw?.consented === true,
  };
}

export const hasCloudKey = (provider: CloudAiProvider) =>
  invoke<boolean>('cloud_ai_has_key', { provider });

export const saveCloudKey = (provider: CloudAiProvider, apiKey: string) =>
  invoke<void>('cloud_ai_save_key', { provider, apiKey });

export const deleteCloudKey = (provider: CloudAiProvider) =>
  invoke<void>('cloud_ai_delete_key', { provider });

export const listCloudModels = (provider: CloudAiProvider) =>
  invoke<string[]>('cloud_ai_list_models', { provider });

export async function askCloudAi(
  config: CloudAiConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (!config.consented) {
    throw new Error('클라우드 AI는 외부 전송 안내를 확인하고 동의한 뒤에 쓸 수 있습니다.');
  }
  const pii = detectPiiInQuery(userPrompt);
  if (pii.length > 0) {
    throw new Error(
      `개인정보(${pii.join(', ')})가 있어 클라우드로 보내지 않았습니다. 지우고 다시 질문해 주세요.`
    );
  }
  const model = config.models[config.provider];
  if (!model) {
    throw new Error('먼저 클라우드 AI 모델을 선택하세요.');
  }
  if (!isTauriEnvironment()) {
    throw new Error('클라우드 AI 연결은 데스크톱 앱(.exe)에서만 됩니다.');
  }
  return invoke<string>('cloud_ai_chat', {
    provider: config.provider,
    model,
    systemPrompt,
    userPrompt,
  });
}
