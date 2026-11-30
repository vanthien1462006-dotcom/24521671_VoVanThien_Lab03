import test from 'node:test'
import assert from 'node:assert/strict'
import { Message, messageSchema } from './Message.js'

test('message schema enforces normalized room, sender, role and text contracts', () => {
  const doc = new Message({ roomId: 'TELEMETRY', senderUid: 'uid-1', senderName: 'Member', role: 'member', text: ' hello ' })
  assert.equal(doc.validateSync(), undefined)
  assert.equal(doc.roomId, 'telemetry')
  assert.equal(doc.text, 'hello')
  assert.ok(new Message({ roomId: 'bad room', senderUid: 'u', senderName: 'M', role: 'member', text: 'x' }).validateSync().errors.roomId)
  assert.ok(new Message({ roomId: 'general', senderUid: 'u', senderName: 'M', role: 'admin', text: 'x' }).validateSync().errors.role)
  assert.equal(messageSchema.options.timestamps, true)
})
