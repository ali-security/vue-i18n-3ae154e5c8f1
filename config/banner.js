const pack = require('../package.json')
const version = process.env.VERSION || pack.version

module.exports =
  '/*!\n' +
  ` * ${pack.name} v${version} \n` +
  ` * (c) 2022 ${pack.author.name}\n` +
  ` * Released under the ${pack.license} License.\n` +
  ' */'
