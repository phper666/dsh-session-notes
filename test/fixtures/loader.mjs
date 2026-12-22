export async function resolve(specifier, context, nextResolve) {
  if (specifier === "@deepseek-ai/dsh-storage-domain") {
    return {
      url: new URL("./dsh-storage-domain.js", import.meta.url).href,
      shortCircuit: true,
    };
  }
  return nextResolve(specifier, context);
}
