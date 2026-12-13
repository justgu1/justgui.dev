// Carregado antes do servidor (node --import). Sem destino configurado, a
// telemetria fica desligada e nada é instrumentado.
import { createRequire, syncBuiltinESMExports } from "node:module";

// Sem gancho de carregamento ESM (module.register): ele passa cada import por
// outra thread e derruba a vazão quase pela metade. Os módulos instrumentados
// são carregados aqui, pelo require, antes de o app os importar.
const INSTRUMENTED = ["node:http", "node:https", "pg", "redis"];

if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim()) {
  try {
    const { startTelemetry } = await import("./sdk.mjs");
    startTelemetry();
    const require = createRequire(import.meta.url);
    for (const name of INSTRUMENTED) require(name);
    syncBuiltinESMExports();
  } catch (error) {
    // telemetria com defeito nunca impede o site de subir
    console.log(
      JSON.stringify({
        time: new Date().toISOString(),
        level: "error",
        message: "telemetria desligada",
        error_type: error?.name,
      })
    );
  }
}
