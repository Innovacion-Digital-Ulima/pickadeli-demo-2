export async function sharedRequest(path="/api/state", options={}) {
  let response;
  try {
    response = await fetch(path,{
      ...options,
      cache:"no-store",
      headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{})},
      signal:AbortSignal.timeout(8000)
    });
  } catch {
    throw Error("No hay conexión con el registro compartido.");
  }
  let data;
  try { data=await response.json(); }
  catch { throw Error("No se pudo leer el registro compartido."); }
  if(!response.ok) {
    const error=Error(data.error??"No se pudo sincronizar la recepción.");
    error.status=response.status;
    error.shared=data.current;
    throw error;
  }
  return data;
}
