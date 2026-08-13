import { describe, expect, it } from 'vitest'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import {
  assistantObservation,
  contentText,
  isHumanPrompt,
  renderToolObservation,
  toolObservation,
  userObservation,
} from '../src/observations.ts'
import { createAssistantMessage } from '@deepseek-ai/dsh-llm'

describe('contentText', () => {
  it('joins text blocks and drops others', () => {
    expect(contentText([
      { type: 'text', text: 'hello' },
      { type: 'text', text: 'world' },
    ], 100)).toBe('hello world')
  })

  it('bounds to maxChars with an ellipsis', () => {
    expect(contentText([{ type: 'text', text: '0123456789' }], 5)).toBe('0123…')
  })
})

describe('isHumanPrompt', () => {
  it('accepts direct user messages only', () => {
    const human = createUserMessage({ content: [{ type: 'text', text: 'hi' }], source: { kind: 'user' } })
    const memory = createUserMessage({
      content: [{ type: 'text', text: 'context' }],
      source: { kind: 'memory', form: 'recall', memoryIds: [], count: 0 },
    })
    expect(isHumanPrompt(human)).toBe(true)
    expect(isHumanPrompt(memory)).toBe(false)
  })
})

describe('observations', () => {
  it('builds bounded user and assistant observations', () => {
    const user = createUserMessage({ content: [{ type: 'text', text: 'please fix the bug' }], source: { kind: 'user' } })
    const assistant = createAssistantMessage({
      content: [{ type: 'text', text: 'fixed it' }],
      source: { provider: 'mock', model: 'mock' },
    })
    expect(userObservation(user, 3, 1000, 500)).toEqual({
      kind: 'user', turn: 3, time: 1000, text: 'please fix the bug',
    })
    expect(assistantObservation(assistant, 3, 1100, 500)).toEqual({
      kind: 'assistant', turn: 3, time: 1100, text: 'fixed it',
    })
  })

  it('renders tool observations with outcomes', () => {
    const success = renderToolObservation('write', JSON.stringify({ file_path: 'a.ts' }), 'ok', false)
    expect(success).toBe('[tool write({"file_path":"a.ts"}) succeeded] -> ok')
    const failure = renderToolObservation('bash', '{"command":"boom"}', '', true)
    expect(failure).toBe('[tool bash({"command":"boom"}) failed]')
  })

  it('builds tool observations', () => {
    const observation = toolObservation('read', '{"file_path":"x"}', 'content', false, 2, 900, 1000)
    expect(observation.kind).toBe('tool')
    expect(observation.turn).toBe(2)
    expect(observation.text).toContain('read')
  })
})
