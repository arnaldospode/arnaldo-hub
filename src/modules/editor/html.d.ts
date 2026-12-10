declare module "*.html" {
  const html: string;
  export default html;
}

declare module "*.css?raw" {
  const css: string;
  export default css;
}
