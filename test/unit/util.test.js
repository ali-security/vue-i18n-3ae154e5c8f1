import { getOwn, isObjectPrototypeKey, merge } from '../../src/util'

describe('util', () => {
  afterEach(() => {
    [Object.prototype, Object, Object.prototype.toString].forEach(target => {
      delete target.polluted
    })
  })

  describe('getOwn', () => {
    it('should not read properties inherited from Object.prototype', () => {
      const obj = { en: { hello: 'hello' } }
      assert.strictEqual(getOwn(obj, 'en'), obj.en)
      assert.strictEqual(getOwn(obj, 'ja'), undefined)
      ;['__proto__', 'constructor', 'toString'].forEach(key => {
        assert.strictEqual(getOwn(obj, key), undefined)
      })
      // `__proto__` can be an own key, e.g. from `JSON.parse`
      assert.deepEqual(
        getOwn(JSON.parse('{"__proto__": {"hello": "hello"}}'), '__proto__'),
        { hello: 'hello' }
      )
    })
  })

  describe('isObjectPrototypeKey', () => {
    it('should detect property names of Object.prototype', () => {
      ;['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty'].forEach(key => {
        assert.strictEqual(isObjectPrototypeKey(key), true)
      })
      ;['en', 'ja-JP', 'prototype', ''].forEach(key => {
        assert.strictEqual(isObjectPrototypeKey(key), false)
      })
    })
  })

  describe('merge', () => {
    it('should not copy into Object.prototype', () => {
      assert.throws(() => merge(Object.prototype, { polluted: 'yes' }), /Invalid value/)
      assert.strictEqual({}.polluted, undefined)
    })

    it('should not merge keys named after Object.prototype properties into built-ins', () => {
      const target = { en: { hello: 'hello' } }
      // e.g. resources parsed from untrusted JSON, where `__proto__` is an own key
      const output = merge(target, JSON.parse(
        '{"__proto__": {"polluted": "yes"}, "constructor": {"polluted": "yes"}, "toString": {"polluted": "yes"},' +
        ' "en": {"__proto__": {"polluted": "yes"}, "constructor": {"polluted": "yes"}, "bye": "bye"}}'
      ))

      // nothing is written into built-in objects
      ;[Object.prototype, Object, Object.prototype.toString].forEach(builtin => {
        assert.strictEqual(Object.prototype.hasOwnProperty.call(builtin, 'polluted'), false)
      })
      assert.strictEqual({}.polluted, undefined)
      // the prototypes are kept
      assert.strictEqual(output, target)
      assert.strictEqual(Object.getPrototypeOf(output), Object.prototype)
      assert.strictEqual(Object.getPrototypeOf(output.en), Object.prototype)
      assert.strictEqual(output.polluted, undefined)
      assert.strictEqual(output.en.polluted, undefined)
      // other keys are merged as own properties
      assert.strictEqual(output.en.hello, 'hello')
      assert.strictEqual(output.en.bye, 'bye')
      assert.deepEqual(output.en.constructor, { polluted: 'yes' })
      assert.deepEqual(output.toString, { polluted: 'yes' })
    })

    it('should not replace Object.prototype of the target with a merged __proto__ key', () => {
      const messages = { en: { hello: 'hello' } }
      merge(messages, JSON.parse('{"__proto__": {"polluted": {"hello": "injected"}}}'))

      assert.strictEqual(Object.getPrototypeOf(messages), Object.prototype)
      assert.strictEqual(messages.polluted, undefined)
      assert.deepEqual(Object.keys(messages), ['en'])
    })
  })
})
