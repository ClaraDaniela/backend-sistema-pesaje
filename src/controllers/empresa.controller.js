import initModels from "../models/index.js";
import { sequelize } from "../config/db.js";
import { handleControllerError } from "./utils/response.js";

const models = initModels(sequelize);
const { empresas } = models;

export const getEmpresas = async (req, res) => {
  const data = await empresas.findAll();
  res.json(data);
};

export const createEmpresa = async (req, res) => {
  const nombreNormalizado = String(req.body.nombre ?? "").trim().toUpperCase();
  const cuit = req.body.cuit?.trim() || null;

  if (!nombreNormalizado) {
    return res.status(400).json({ error: "El nombre de la empresa es obligatorio" });
  }

  try {
    // Chequeo previo: avisa antes de intentar insertar
    const existente = await empresas.findOne({ where: { nombre: nombreNormalizado } });

    if (existente) {
      return res.status(409).json({
        error: `Ya existe una empresa cargada como ${nombreNormalizado}`
      });
    }

    const empresa = await empresas.create({
      nombre: nombreNormalizado,
      cuit,
    });

    res.status(201).json(empresa);

  } catch (err) {
    // Respaldo: si dos usuarios cargan el mismo nombre a la vez, salta el índice único
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        error: `Ya existe una empresa cargada como ${nombreNormalizado}`
      });
    }

    return handleControllerError(res, err, "Error al crear la empresa");
  }
};