import initModels from "../models/index.js";
import { sequelize } from "../config/db.js";

const models = initModels(sequelize);
const { vehiculos } = models;


const normalizarPatente = (p) =>
  String(p ?? "").toUpperCase().replace(/[\s-]/g, "");

export const createVehiculo = async (req, res) => {
  const { descripcion, tara_kg, tipo_vehiculo_id } = req.body;
  const patente = normalizarPatente(req.body.patente);

  if (!patente) {
    return res.status(400).json({ error: "La patente es obligatoria" });
  }

  try {
    // Chequeo previo: avisa antes de intentar insertar
    const existente = await vehiculos.findOne({ where: { patente } });

    if (existente) {
      return res.status(409).json({
        error: `La patente ${patente} ya está cargada`
      });
    }

    const vehiculo = await vehiculos.create({
      patente,
      descripcion,
      tara_kg,
      tipo_vehiculo_id: Number(tipo_vehiculo_id),
    });

    res.status(201).json(vehiculo);
  } catch (err) {
    // Respaldo: si dos usuarios cargan la misma a la vez, salta el índice único
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        error: `La patente ${patente} ya está cargada`
      });
    }

    console.error(err);
    res.status(500).json({ error: "Error al crear vehículo" });
  }
};

export const getVehiculosByTipo = async (req, res) => {
  try {
    const { tipo_vehiculo_id } = req.query;

    const where = {};

    if (tipo_vehiculo_id) {
      where.tipo_vehiculo_id = Number(tipo_vehiculo_id);
    }

    const data = await vehiculos.findAll({
      where,
      order: [["patente", "ASC"]],
    });

    res.json(data);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al obtener vehículos" });
  }
};