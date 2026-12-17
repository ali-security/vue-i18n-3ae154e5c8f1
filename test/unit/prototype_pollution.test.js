describe('locales named after Object.prototype properties', () => {
  const locales = ['__proto__', 'constructor', 'toString']
  const builtins = [Object.prototype, Object, Object.prototype.toString]
  const ignoreWarning = locale => `[vue-i18n] Ignore '${locale}' locale: it is a property name of Object.prototype`
  const assertNotPolluted = targets => {
    targets.forEach(target => {
      assert.strictEqual(Object.prototype.hasOwnProperty.call(target, 'polluted'), false)
    })
    assert.strictEqual({}.polluted, undefined)
  }

  let spy
  beforeEach(() => {
    spy = sinon.spy(console, 'warn')
  })

  afterEach(() => {
    spy.restore()
    builtins.forEach(target => {
      delete target.polluted
    })
  })

  ;[
    ['setLocaleMessage', 'messages', 'message'],
    ['mergeLocaleMessage', 'messages', 'message'],
    ['setDateTimeFormat', 'dateTimeFormats', { year: 'numeric' }],
    ['mergeDateTimeFormat', 'dateTimeFormats', { year: 'numeric' }],
    ['setNumberFormat', 'numberFormats', { style: 'decimal' }],
    ['mergeNumberFormat', 'numberFormats', { style: 'decimal' }]
  ].forEach(([method, option, value]) => {
    describe(method, () => {
      locales.forEach(locale => {
        it(`should ignore ${locale}`, () => {
          const options = {
            locale: 'en',
            messages: { en: { hello: 'hello' } },
            dateTimeFormats: { en: { short: { year: 'numeric' } } },
            numberFormats: { en: { decimal: { style: 'decimal' } } }
          }
          const i18n = new VueI18n(options)
          i18n[method](locale, { polluted: value })

          // nothing is written into built-in objects
          assertNotPolluted(builtins)
          // the object the application passed in keeps its prototype and gets no entry
          assert.strictEqual(Object.getPrototypeOf(options[option]), Object.prototype)
          assert.deepEqual(Object.keys(options[option]), ['en'])
          assert(spy.calledWith(ignoreWarning(locale)))
        })
      })
    })
  })

  locales.forEach(locale => {
    it(`getters should return an empty object for ${locale}`, () => {
      const i18n = new VueI18n({
        locale: 'en',
        messages: { en: { hello: 'hello' } }
      })
      ;[
        i18n.getLocaleMessage(locale),
        i18n.getDateTimeFormat(locale),
        i18n.getNumberFormat(locale)
      ].forEach(got => {
        assert.strictEqual(Object.getPrototypeOf(got), Object.prototype)
        assert.deepEqual(Object.keys(got), [])
      })
    })
  })

  it('t and te should not resolve built-ins', () => {
    const i18n = new VueI18n({
      locale: 'xx',
      fallbackLocale: '__proto__',
      silentTranslationWarn: true,
      messages: { en: { hello: 'hello' } }
    })
    assert.strictEqual(i18n.t('toString'), 'toString')
    assert.strictEqual(i18n.te('toString', '__proto__'), false)
    assert.strictEqual(i18n.te('hello', 'en'), true)
  })

  it('should not inject messages into another instance that shares the messages', () => {
    const messages = { en: { hello: 'hello' } }
    const options = {
      locale: 'ja',
      fallbackLocale: 'en',
      silentTranslationWarn: true,
      silentFallbackWarn: true,
      messages
    }
    const a = new VueI18n(options)
    a.setLocaleMessage('__proto__', { ja: { hello: 'injected' } })
    a.mergeLocaleMessage('__proto__', { ja: { hello: 'injected' } })
    const b = new VueI18n(options)

    assert.strictEqual(a.t('hello'), 'hello')
    assert.strictEqual(b.t('hello'), 'hello')
  })

  it('merge methods should not merge keys of a message into built-ins', () => {
    const i18n = new VueI18n({
      locale: 'en',
      messages: { en: { hello: 'hello' } }
    })
    // e.g. resources parsed from untrusted JSON, where `__proto__` is an own key
    i18n.mergeLocaleMessage('en', JSON.parse(
      '{"__proto__": {"polluted": "yes"}, "constructor": {"polluted": "yes"}, "bye": "bye"}'
    ))
    i18n.mergeDateTimeFormat('en', JSON.parse('{"__proto__": {"polluted": {"year": "numeric"}}}'))
    i18n.mergeNumberFormat('en', JSON.parse('{"__proto__": {"polluted": {"style": "decimal"}}}'))

    assertNotPolluted(builtins)
    assert.strictEqual(i18n.t('hello'), 'hello')
    assert.strictEqual(i18n.t('bye'), 'bye')
    assert.strictEqual(i18n.getLocaleMessage('en').polluted, undefined)
    assert.strictEqual(i18n.getDateTimeFormat('en').polluted, undefined)
    assert.strictEqual(i18n.getNumberFormat('en').polluted, undefined)
  })

  it('sharedMessages should ignore them', () => {
    const messages = { en: { hello: 'hello' } }
    const vm = new Vue({
      i18n: {
        locale: 'en',
        messages,
        // e.g. resources parsed from untrusted JSON, where `__proto__` is an own key
        sharedMessages: JSON.parse(
          '{"__proto__": {"polluted": "yes"}, "constructor": {"polluted": "yes"}, "ja": {"hello": "こんにちは"}}'
        )
      }
    })

    assertNotPolluted([Object.prototype, Object])
    assert.strictEqual(Object.getPrototypeOf(messages), Object.prototype)
    assert.deepEqual(Object.keys(messages), ['en', 'ja'])
    assert.strictEqual(vm.$t('hello', 'ja'), 'こんにちは')
    assert(spy.calledWith(ignoreWarning('__proto__')))
    assert(spy.calledWith(ignoreWarning('constructor')))
  })

  it('custom blocks should ignore them', () => {
    const messages = { en: { hello: 'hello' } }
    const vm = new Vue({
      i18n: { locale: 'en', messages },
      __i18n: [
        '{"__proto__": {"polluted": "yes"}}',
        '{"constructor": {"polluted": "yes"}}',
        '{"ja": {"hello": "こんにちは"}}'
      ]
    })

    assertNotPolluted([Object.prototype, Object])
    assert.strictEqual(Object.getPrototypeOf(messages), Object.prototype)
    assert.deepEqual(Object.keys(messages), ['en', 'ja'])
    assert.strictEqual(vm.$t('hello', 'ja'), 'こんにちは')
    assert(spy.calledWith(ignoreWarning('__proto__')))
    assert(spy.calledWith(ignoreWarning('constructor')))
  })

  it('custom blocks should ignore them in the global messages', () => {
    const i18n = new VueI18n({
      locale: 'en',
      messages: { en: {} }
    })
    new Vue({
      i18n,
      // e.g. resources parsed from untrusted JSON, where `__proto__` is an own key
      __i18n: [
        '{"__proto__": {"polluted": "yes"}, "ja": {"hello": "こんにちは"}}',
        '{"constructor": {"polluted": "yes"}}',
        '{"toString": {"polluted": "yes"}}'
      ]
    })

    assertNotPolluted(builtins)
    assert.deepEqual(i18n.getLocaleMessage('ja'), { hello: 'こんにちは' })
    assert.deepEqual(Object.keys(i18n.messages), ['en', 'ja'])
  })
})
