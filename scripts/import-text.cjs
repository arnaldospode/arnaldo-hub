module.exports = function importText(source) {
  return `export default ${JSON.stringify(source)};`;
};
