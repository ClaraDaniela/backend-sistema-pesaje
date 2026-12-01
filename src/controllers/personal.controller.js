import initModels from "../models/index.js";
import { sequelize } from "../config/db.js";

const models = initModels(sequelize);
const { personal, tipo_personal } = models;

export const getPersonal = async (req, res) => {
  const data = await personal.findAll({
    attributes: [
      ["id_personal", "id"],
      "nombre",
      "apellido",
      "activo"
    ]
  });
  res.json(data);
};

export const createPersonal = async (req, res) => {
  const { nombre, apellido, tipo } = req.body;

  if (!nombre?.trim() || !apellido?.trim()) {
    return res.status(400).json({
      error: "Nombre y apellido son obligatorios"
    });
  }

  const nombreNormalizado = nombre.trim().toUpperCase();
  const apellidoNormalizado = apellido.trim().toUpperCase();

  try {
    const tipoPersonal = await tipo_personal.findOne({
      where: { tipo }
    });

    if (!tipoPersonal) {
      return res.status(400).json({
        error: "Tipo de personal inválido"
      });
    }

    // Chequeo previo: permite avisar antes de intentar insertar
    const existente = await personal.findOne({
      where: { nombre: nombreNormalizado, apellido: apellidoNormalizado }
    });

    if (existente) {
      return res.status(409).json({
        error: `Ya existe una persona cargada como ${nombreNormalizado} ${apellidoNormalizado}`
      });
    }

    const persona = await personal.create({
      nombre: nombreNormalizado,
      apellido: apellidoNormalizado,
      id_tipo_personal: tipoPersonal.id_tipo_personal
    });

    res.status(201).json({
      id: persona.id_personal,
      nombre: persona.nombre,
      apellido: persona.apellido,
      activo: persona.activo
    });

  } catch (error) {
    // Respaldo: si dos usuarios cargan lo mismo a la vez, salta el índice único
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        error: `Ya existe una persona cargada como ${nombreNormalizado} ${apellidoNormalizado}`
      });
    }
    res.status(500).json({ error: error.message });
  }
};

export const getChoferes = async (req, res) => {
  try {
    const choferes = await personal.findAll({
      attributes: [
        ["id_personal", "id"],
        "nombre",
        "apellido",
        "activo"
      ],
      include: [{
        model: tipo_personal,
        as: "id_tipo_personal_tipo_personal",
        where: { tipo: "CHOFER" }
      }]
    });

    res.json(choferes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};