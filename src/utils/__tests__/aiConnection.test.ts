import { describe, expect, it } from 'vitest';
import { askCloudAi, parseCloudAiConfig } from '../cloudAi';
import { DetectedServer, LocalAiModelInfo, chooseConnection } from '../localAiSetup';

const model = (id: string, installed: boolean): LocalAiModelInfo => ({
  id,
  label: id,
  note: '',
  file: '',
  url: '',
  size: 1,
  minRamGb: 1,
  installed,
  partialBytes: 0,
});

const ollama: DetectedServer = {
  kind: 'ollama',
  name: 'Ollama',
  provider: 'ollama',
  baseUrl: 'http://127.0.0.1:11434',
  running: true,
  canStart: false,
  models: ['gemma4:e2b'],
};

const none = { provider: 'ollama', baseUrl: 'http://127.0.0.1:11434', model: '' } as const;

describe('로컬 AI 자동 연결 대상 고르기', () => {
  it('앱이 설치한 AI를 먼저 쓰고, 없으면 켜져 있는 다른 AI를 쓴다', () => {
    const status = { runtimeInstalled: true, recommendedModel: 'b', models: [model('a', true), model('b', true)] };
    expect(chooseConnection(none, status, [ollama])?.model).toBe('b');
    expect(chooseConnection({ ...none, provider: 'managed', model: 'a' }, status, [])?.model).toBe('a');

    const empty = { runtimeInstalled: false, recommendedModel: 'b', models: [model('b', true)] };
    expect(chooseConnection(none, empty, [ollama])).toEqual({
      provider: 'ollama',
      baseUrl: ollama.baseUrl,
      model: 'gemma4:e2b',
    });
    expect(chooseConnection(none, empty, [{ ...ollama, models: [] }])).toBeNull();
  });
});

describe('클라우드 AI 전송 전 확인', () => {
  const ready = { provider: 'anthropic', models: { anthropic: 'claude-opus-5-6' }, consented: true } as const;

  it('동의하지 않았거나 개인정보가 있으면 보내지 않는다', async () => {
    await expect(askCloudAi({ ...ready, consented: false }, '', '질문')).rejects.toThrow('동의');
    await expect(askCloudAi(ready, '', '연락처 010-1234-5678 교사 건')).rejects.toThrow('개인정보');
  });

  it('예전 설정에는 클라우드 값이 없으므로 동의 안 함으로 시작한다', () => {
    expect(parseCloudAiConfig(undefined)).toEqual({ provider: 'anthropic', models: {}, consented: false });
  });
});
