import "dotenv/config";
import { enviarReporteUbicaciones } from "./src/jobs/ReporteUbicaciones.js";

await enviarReporteUbicaciones();
console.log("OK, enviado");
process.exit(0);
