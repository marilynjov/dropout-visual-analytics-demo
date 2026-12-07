#!/usr/bin/env python3
"""Generate a fully synthetic dataset for the dropout dashboard.

Nothing here is sampled from real records: every student, school, name and
identifier is invented. Only the table schemas, the category labels the
dashboard's SQL depends on (faculty codes, status values, admission types,
city names) and the public program catalogue are reused.

The output mirrors the eight files the notebooks load (same file names, same
column names and types) and is written straight into
src/vendor/parallel-sets/files and src/vendor/icicle/files.

    backend/venv/bin/python scripts/generate_demo_data.py
    backend/venv/bin/python scripts/generate_demo_data.py --students 12000 --seed 7

Planted patterns (see PATTERNS at the bottom of the run output):
  1. dropout concentrated in the first four semesters
  2. low credit-approval rate predicts dropout
  3. sharp GPA threshold around 3.5
  4. suspensions / academic probation predict dropout
  5. strata 1-2 drop out more, unless they hold an internal scholarship
  6. school-ranking admissions almost never drop out
  7. weaker schools and cities outside Bogota drop out more
  8. EDIR is a small extreme-dropout program; FISI loses high-GPA students
  9. EDIR and GOBI are "gateway" programs; NADI and CONT receive transfers
 10. EDUC is split into six tiny programs; DERE, ECON, MEDI are one big program
 11. recent cohorts are mostly active; dropout bump for 2019-20..2021-10 entrants
 12. double-program students stay longer and drop out less
"""
import argparse
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parent.parent

# Column name / arrow type of every table, copied from the real files so the
# synthetic ones are drop-in replacements. Columns the generator does not fill
# are written as typed nulls.
SCHEMAS = json.loads(r'''{
"informacion":[["CODIGO_ESTUDIANTE","int64"],["PERIODO","int64"],["LOGIN","large_string"],["PRIMER_NOMBRE","large_string"],["SEGUNDO_NOMBRE","large_string"],["PRIMER_APELLIDO","large_string"],["SEGUNDO_APELLIDO","large_string"],["TIPO_DOCUMENTO","large_string"],["NUMERO_DOCUMENTO","large_string"],["FECHA_NACIMIENTO","timestamp[ns]"],["EDAD","int32"],["GENERO","large_string"],["CODIGO_FACULTAD_PROGRAMA_1","large_string"],["CODIGO_DEPARTAMENTO_PROGRAMA_1","large_string"],["CODIGO_PROGRAMA_1","large_string"],["PROGRAMA_1","large_string"],["NIVEL_PROGRAMA_1","large_string"],["CODIGO_FACULTAD_PROGRAMA_2","large_string"],["CODIGO_DEPARTAMENTO_PROGRAMA_2","large_string"],["CODIGO_PROGRAMA_2","large_string"],["PROGRAMA_2","large_string"],["NIVEL_PROGRAMA_2","large_string"],["CODIGO_FACULTAD_PROGRAMA_3","large_string"],["CODIGO_DEPARTAMENTO_PROGRAMA_3","large_string"],["CODIGO_PROGRAMA_3","large_string"],["PROGRAMA_3","large_string"],["NIVEL_PROGRAMA_3","large_string"],["ESTADO_ACADEMICO","large_string"],["ESTADO_DISCIPLINARIO","large_string"],["MATRICULADO_PERIODO_ACTUAL","large_string"],["ULTIMO_PERIODO_MATRICULADO","large_string"],["_matriculado_en_current_periods","uint32"],["PERIODO_CATALOGO","large_string"],["PENALIZADO_EXTRACREDITACION","large_string"],["PENSUM_REFORMADO","large_string"],["PROMEDIO_MOVIL","double"],["CREDITOS_MAXIMOS","double"],["EXTRACREDITACION","large_string"],["DANE_COLEGIO","large_string"],["NOMBRE_COLEGIO","large_string"],["CIUDAD_COLEGIO","large_string"],["DEPARTAMENTO_COLEGIO","large_string"],["PUNTAJE_ICFES","large_string"],["PUNTAJE_ICFES_LECTURA_CRITICA","large_string"],["PUNTAJE_ICFES_MATEMATICAS","large_string"],["PUNTAJE_ICFES_CIENCIAS_SOCIALES","large_string"],["PUNTAJE_ICFES_CIENCIAS_NATURALES","large_string"],["PUNTAJE_ICFES_INGLES","large_string"],["ESTRATO_SOCIAL","large_string"],["TIPO_ADMISION","large_string"],["PRIMER_NOMBRE_IDENTITARIO","large_string"],["SEGUNDO_NOMBRE_IDENTITARIO","large_string"],["PRIMER_APELLIDO_IDENTITARIO","large_string"],["SEGUNDO_APELLIDO_IDENTITARIO","large_string"],["CORREO_PERSONAL","large_string"],["TELEFONO_CELULAR","large_string"],["DIRECCION_RESIDENCIA","large_string"],["CIUDAD_RESIDENCIA","large_string"],["DEPARTAMENTO_RESIDENCIA","large_string"],["PAIS_RESIDENCIA","large_string"],["NOMBRE_PADRE","large_string"],["TELEFONO_PADRE","large_string"],["NOMBRE_MADRE","large_string"],["TELEFONO_MADRE","large_string"],["NOMBRE_REPRESENTANTE_FINANCIERO","large_string"],["DIRECCION_REPRESENTANTE_FINANCIERO","large_string"],["TELEFONO_REPRESENTANTE_FINANCIERO","large_string"],["CORREO_REPRESENTANTE_FINANCIERO","large_string"],["CODIGOS_FACULTADES","large_string"],["NUMERO_PRUEBAS_ACADEMICAS","uint32"],["PERIODOS_PRUEBAS_ACADEMICAS","large_string"],["NUMERO_INCOMPLETOS_TOTALES","uint32"],["PERIODOS_INCOMPLETOS_TOTALES","large_string"],["NUMERO_RETIROS_TOTALES","uint32"],["PERIODOS_RETIROS_TOTALES","large_string"],["NUMERO_SUSPENSIONES_ACADEMICAS","uint32"],["PERIODOS_SUSPENSIONES_ACADEMICAS","large_string"],["GRADUADO_PR","large_string"],["GRADUADO_PR_PROGRAMAS","large_string"],["GRADUADO_ES","large_string"],["GRADUADO_ES_PROGRAMAS","large_string"],["GRADUADO_MA","large_string"],["GRADUADO_MA_PROGRAMAS","large_string"],["GRADUADO_DO","large_string"],["GRADUADO_DO_PROGRAMAS","large_string"],["FINANCIAMIENTO_HISTORICO","large_string"],["FINANCIAMIENTO_PRINCIPAL_ACTUAL","large_string"],["CREDITOS_PROMEDIO_PONDERADO_SEMESTRE","double"]],
"historial":[["PERIODO","int64"],["CODIGO_ESTUDIANTE","int64"],["PGA","float"],["PROMEDIO_SEMESTRAL","float"],["CREDITOS_PGA","float"],["DESCRIPCION_NIVEL_PROGRAMA","large_string"],["CREDITOS_APROBADOS","double"],["CREDITOS_REPROBADOS","double"],["CREDITOS_INCOMPLETOS","double"],["CREDITOS_RETIRADOS","double"],["CREDITOS_PENDIENTES","double"],["CREDITOS_HOMOLOGADOS","double"],["PORCENTAJE_CREDITOS_APROBADOS","double"],["TOTAL_SEMESTRES_MATRICULADOS","double"],["MATERIA_POR_TERCERA_VEZ","large_string"],["CREDITOS_APROBADOS_SEMESTRE","double"],["CREDITOS_REPROBADOS_SEMESTRE","double"],["CREDITOS_INCOMPLETOS_SEMESTRE","double"],["CREDITOS_RETIRADOS_SEMESTRE","double"],["CREDITOS_PENDIENTES_SEMESTRE","double"],["CREDITOS_HOMOLOGADOS_SEMESTRE","double"],["PORCENTAJE_CREDITOS_APROBADOS_SEMESTRE","double"]],
"desercion":[["CODIGO_ESTUDIANTE","int64"],["PERIODO","int64"],["TRAYECTORIA","int64"],["NIVEL_ACADEMICO","large_string"],["PERIODO_GRADUACION","int64"],["CODIGO_PROGRAMA_GRADUACION","large_string"],["REGISTRA_MATERIAS","int8"],["REGISTRA_PAGO_MATRICULA","int8"],["ES_GRADUADO","int32"],["AUSENTE_EN_PERIODO","int8"],["PERIODOS_INACTIVOS_CONSECUTIVOS","int64"],["PERIODO_INICIO_INACTIVIDAD","int64"],["NUMERO_VECES_INACTIVO","int64"],["NUMERO_VECES_DESERTOR","int64"],["ESTATUS_ESTUDIANTE","large_string"],["ID_PERSONA","large_binary"]],
"estados_academicos":[["PERIODO","int64"],["CODIGO_ESTUDIANTE","int64"],["LOGIN","large_string"],["SEMESTRE_SEGUN_CREDITOS","decimal128(6, 2)"],["MATRICULADO_PERIODO_ACTUAL","large_string"],["ESTADO_ACADEMICO","large_string"],["ESTADO_DISCIPLINARIO","large_string"],["CODIGO_PROGRAMA_1","large_string"],["PROGRAMA_1","large_string"],["NIVEL_PROGRAMA_1","large_string"],["CODIGO_PROGRAMA_2","large_string"],["PROGRAMA_2","large_string"],["NIVEL_PROGRAMA_2","large_string"],["CODIGO_PROGRAMA_3","large_string"],["PROGRAMA_3","large_string"],["NIVEL_PROGRAMA_3","large_string"],["ESTADO_RETIRO","large_string"],["DESCRIPCION_ESTADO_RETIRO","large_string"],["OPCIONES_INSCRITAS","large_string"],["REINTEGRO_REINGRESO","large_string"],["SUSPENSION_DISCIPLINARIA","int32"],["ESTADO_ACADEMICO_INICIAL","large_string"],["PERIODO_ESTADO_ACADEMICO_INICIAL","int32"],["ESTADO_ACADEMICO_FINAL","large_string"],["PERIODO_ESTADO_ACADEMICO_FINAL","int32"],["ENTRA_A_SUSPENSION","bool"],["ENTRA_A_PRUEBA_ACADEMICA","bool"],["SUSPENSIONES_ACUMULADAS","uint32"],["PRUEBAS_ACADEMICAS_ACUMULADAS","uint32"],["SUSPENSIONES_ULTIMOS_4_PERIODOS","uint32"],["PRUEBAS_ACADEMICAS_ULTIMOS_4_PERIODOS","uint32"],["INCOMPLETOS_TOTALES_ACUMULADOS","int64"],["SUSPENSIONES_DISCIPLINARIAS","uint32"],["PERIODOS_SUSPENSION_DISCIPLINARIA","large_string"]],
"transferencias":[["ID_PERSONA","large_binary"],["PERIODO","large_string"],["CODIGO_ESTUDIANTE","large_string"],["PIDM","int32"],["CODIGO_NIVEL_PROGRAMA_1","large_string"],["NIVEL_PROGRAMA_1","large_string"],["CODIGO_PROGRAMA_1","large_string"],["PROGRAMA_1","large_string"],["CODIGO_FACULTAD_PROGRAMA_1","large_string"],["FACULTAD_PROGRAMA_1","large_string"],["CODIGO_DEPARTAMENTO_PROGRAMA_1","large_string"],["DEPARTAMENTO_PROGRAMA_1","large_string"],["CODIGO_NIVEL_PROGRAMA_ANTERIOR","large_string"],["NIVEL_PROGRAMA_ANTERIOR","large_string"],["DESCRIPCION_NIVEL_PROGRAMA_ANTERIOR","large_string"],["PROGRAMA_ANTERIOR","large_string"],["DESCRIPCION_PROGRAMA_ANTERIOR","large_string"],["CODIGO_FACULTAD_PROGRAMA_ANTERIOR","large_string"],["DESCRIPCION_FACULTAD_PROGRAMA_ANTERIOR","large_string"],["CODIGO_DEPARTAMENTO_PROGRAMA_ANTERIOR","large_string"],["DESCRIPCION_DEPARTAMENTO_PROGRAMA_ANTERIOR","large_string"],["CODIGO_SOBRE_PASO","large_string"],["PERIODO_SOBRE_PASO","large_string"],["DESCRIPCION_SOBRE_PASO","large_string"],["CODIGO_TIPO_ADMISION","large_string"],["DESCRIPCION_TIPO_ADMISION","large_string"],["PERIODO_TRANSFERENCIA_DESDE_ED","large_string"],["PERIODO_TRANSFERENCIA_HACIA_ED","large_string"]],
"financiamiento":[["PERIODO","int64"],["CODIGO_ESTUDIANTE","int64"],["TIPO_FINANCIAMIENTO_ESPECIFICO","large_string"],["FECHA_AFECTACION","date32[day]"],["TIPO_SECCION","large_string"],["CONCEPTO_MATRICULA","large_string"],["OP_PRINCIPAL_PARCIAL","large_string"],["PORCENTAJE_APORTE_ITEM","double"],["TOTAL_PAGADO","double"],["RANKING","uint32"],["DESCRIPCION_NIVEL_PROGRAMA_1","large_string"],["TIPO_FINANCIAMIENTO_PRINCIPAL_SEMESTRE","large_string"],["TIPO_FINANCIAMIENTO_PRINCIPAL","large_string"],["TIPO_MATRICULA_SEMESTRE","large_string"],["ID_PERSONA","large_binary"]],
"matriculados":[["PERIODO","large_string"],["CODIGO_ESTUDIANTE","large_string"],["ID_PERSONA","large_binary"],["PIDM","large_string"],["PRIMER_NOMBRE","large_string"],["SEGUNDO_NOMBRE","large_string"],["PRIMER_APELLIDO","large_string"],["SEGUNDO_APELLIDO","large_string"],["TIPO_DOCUMENTO","large_string"],["NUMERO_DOCUMENTO","large_string"],["GENERO","large_string"],["MATRICULADO_PERIODO_ACTUAL","large_string"],["FECHA_NACIMIENTO","timestamp[ns]"],["EDAD","int32"],["TIPO_ESTADO_CIVIL","large_string"],["NACIONALIDAD","large_string"],["CODIGO_NIVEL_PROGRAMA_1","large_string"],["NIVEL_PROGRAMA_1","large_string"],["CODIGO_FACULTAD_PROGRAMA_1","large_string"],["FACULTAD_PROGRAMA_1","large_string"],["CODIGO_DEPARTAMENTO_PROGRAMA_1","large_string"],["DEPARTAMENTO_PROGRAMA_1","large_string"],["CODIGO_PROGRAMA_1","large_string"],["PROGRAMA_1","large_string"],["CODIGO_NIVEL_PROGRAMA_2","large_string"],["NIVEL_PROGRAMA_2","large_string"],["CODIGO_FACULTAD_PROGRAMA_2","large_string"],["FACULTAD_PROGRAMA_2","large_string"],["CODIGO_DEPARTAMENTO_PROGRAMA_2","large_string"],["DEPARTAMENTO_PROGRAMA_2","large_string"],["CODIGO_PROGRAMA_2","large_string"],["PROGRAMA_2","large_string"],["CODIGO_NIVEL_PROGRAMA_3","large_string"],["NIVEL_PROGRAMA_3","large_string"],["CODIGO_FACULTAD_PROGRAMA_3","large_string"],["FACULTAD_PROGRAMA_3","large_string"],["CODIGO_DEPARTAMENTO_PROGRAMA_3","large_string"],["DEPARTAMENTO_PROGRAMA_3","large_string"],["CODIGO_PROGRAMA_3","large_string"],["PROGRAMA_3","large_string"],["LOGIN","large_string"],["CIUDAD","large_string"],["DEPARTAMENTO","large_string"],["PAIS","large_string"],["CORREO_UNIANDES","large_string"],["CORREO_ALTERNO","large_string"],["TELEFONO_RESIDENCIA","large_string"],["TELEFONO_CELULAR","large_string"],["TELEFONO_TRABAJO","large_string"],["DIRECCION","large_string"],["SSC","decimal128(6, 2)"],["SUSPENSION_DISCIPLINARIA","int32"],["CODE_ESTADO_ACADEMICO","large_string"],["DESC_ESTADO_ACADEMICO","large_string"],["TIPO_ADMIS","large_string"],["DESC_TIPO_ADMISION","large_string"],["PERIODO_TIPO_ADMIS","large_string"],["CODE_ESTADO_ACADEMICO_2","large_string"],["ESTADO_RETIRO","large_string"],["DESCRIPCION_ESTADO_RETIRO","large_string"],["TIPO_ADMIS_RC","large_string"],["LLAVE_TERM_PIDM","large_string"],["MOTIVO_RETIRO","large_string"],["SOBRE_PASO","large_string"],["CODIGO_SOBRE_PASO","large_string"],["PERIODO_SOBRE_PASO","large_string"],["DESCRIPCION_SOBRE_PASO","large_string"],["PERIODO_CATALOGO","large_string"],["PROGRAMA_REFORMADO","large_string"],["PENALIZADO_EXTRACREDITACION","large_string"],["PENSUM_REFORMADO","large_string"],["PROMEDIO_MOVIL","decimal128(8, 2)"],["CREDITOS_INICIALES","decimal128(12, 2)"],["CREDITOS_MINIMOS","decimal128(12, 2)"],["CREDITOS_MAXIMOS","decimal128(12, 2)"],["EXTRACREDITOS","decimal128(12, 2)"],["CREDITOS_INSCRITOS","int32"],["ESTUDIANTE_NUEVO","large_string"],["PROMEDIO_ACUMULADO","decimal128(8, 2)"],["LLAVE_PERIODO_CODIGO","large_string"],["OPCIONES_INSCRITAS_PROGRAMA","large_string"],["RESPUESTA_SOLICITUD_PROGRAMA_REF","large_string"],["REINTEGRO_REINGRESO","large_string"],["CONTEO_CRN","int64"],["CONTEO_HR","int64"],["CODIGO_FACULTAD","large_string"],["CODIGO_ESTADO_ESTUDIANTE","large_string"],["ESTADO_ESTUDIANTE","large_string"],["CREDITO_APROBADO_GLOBAL","float"],["FECHA_CARGA","date32[day]"]]
}''')

# ── Calendar ────────────────────────────────────────────────────────────────
PERIODS = np.array([y * 100 + s for y in range(2012, 2026) for s in (10, 20)])
P0 = int(np.where(PERIODS == 201510)[0][0])   # first cohort kept by the dashboard
CUR = len(PERIODS) - 1                        # 202520, the "current" period

# ── Catalogue ───────────────────────────────────────────────────────────────
FACULTIES = {
    "IN": "INGENIERÍA", "AD": "ADMINISTRACIÓN", "AQ": "ARQUITECTURA Y DISEÑO",
    "HU": "CIENCIAS SOCIALES", "DE": "DERECHO", "EC": "ECONOMÍA", "CI": "CIENCIAS",
    "AT": "ARTES Y HUMANIDADES", "ME": "MEDICINA", "ED": "EDUCACIÓN",
    "ES": "DECANATURA DE ESTUDIANTES", "EG": "ESC DE GOBIERNO ALBERTO LLERAS",
}
# faculty, code, name, department, weight, dropout log-odds, share arriving by transfer
PROGRAMS = [
    ("IN", "IIND", "Ingeniería Industrial", "IIND", 1100, -0.25, 0.13),
    ("IN", "ISIS", "Ingeniería de Sistemas y Computación", "ISIS", 900, 0.05, 0.13),
    ("IN", "IMEC", "Ingeniería Mecánica", "IMEC", 550, 0.20, 0.08),
    ("IN", "ICIV", "Ingeniería Civil", "ICIV", 550, 0.00, 0.10),
    ("IN", "IBIO", "Ingeniería Biomédica", "IBIO", 450, 0.05, 0.10),
    ("IN", "IQUI", "Ingeniería Química", "IQUI", 350, -0.05, 0.08),
    ("IN", "IELC", "Ingeniería Electrónica", "IELC", 200, 0.30, 0.10),
    ("AD", "ADMI", "Administración de Empresas", "ADMI", 1100, -0.10, 0.22),
    ("AD", "CONT", "Contaduría Internacional", "ADMI", 150, 0.20, 0.45),
    ("AQ", "DISO", "Diseño", "DISE", 750, -0.30, 0.20),
    ("AQ", "ARQU", "Arquitectura", "ARQU", 600, -0.15, 0.11),
    ("HU", "PSIC", "Psicología", "PSIC", 450, -0.15, 0.25),
    ("HU", "CPOL", "Ciencia Política", "CPOL", 300, 0.15, 0.15),
    ("HU", "LCUL", "Lenguas y Cultura", "LCUL", 160, 0.55, 0.22),
    ("HU", "ANTR", "Antropología", "ANTR", 130, -0.20, 0.25),
    ("HU", "FILO", "Filosofía", "FILO", 110, 0.10, 0.28),
    ("DE", "DERE", "Derecho", "DERE", 900, -0.65, 0.15),
    ("EC", "ECON", "Economía", "ECON", 800, -0.40, 0.15),
    ("CI", "FISI", "Física", "FISI", 250, 0.10, 0.09),
    ("CI", "BIOL", "Biología", "BIOL", 200, 0.20, 0.20),
    ("CI", "MICR", "Microbiología", "MICR", 150, -0.10, 0.25),
    ("CI", "MATE", "Matemáticas", "MATE", 130, 0.25, 0.22),
    ("CI", "QUIM", "Química", "QUIM", 120, 0.60, 0.12),
    ("AT", "ARTE", "Arte", "ARTE", 200, 0.35, 0.22),
    ("AT", "MUSI", "Música", "MUSI", 180, 0.50, 0.14),
    ("AT", "LITE", "Literatura", "LITE", 140, 0.30, 0.20),
    ("AT", "NADI", "Narrativas Digitales", "CPER", 130, -0.30, 0.50),
    ("ME", "MEDI", "Medicina", "MEDI", 500, -0.30, 0.12),
    ("ED", "LART", "Licenciatura en Artes", "CIFE", 40, -0.20, 0.30),
    ("ED", "LBIO", "Licenciatura en Biología", "CIFE", 40, -0.20, 0.30),
    ("ED", "LMAT", "Licenciatura en Matemáticas", "CIFE", 40, -0.20, 0.30),
    ("ED", "LFIS", "Licenciatura en Física", "CIFE", 40, -0.20, 0.30),
    ("ED", "LHIS", "Licenciatura en Historia", "CIFE", 40, -0.20, 0.30),
    ("ED", "LFIL", "Licenciatura en Filosofía", "CIFE", 40, -0.20, 0.30),
    ("ES", "EDIR", "Estudios Dirigidos", "EDIR", 210, 2.60, 0.00),
    ("EG", "GOBI", "Gobierno y Asuntos Públicos", "EGOB", 200, 0.20, 0.10),
    ("ES", "OPYE", "Open Year", "DECA", 0, 0.00, 0.00),   # excluded by the dashboard
]
P_FAC = np.array([p[0] for p in PROGRAMS], dtype=object)
P_CODE = np.array([p[1] for p in PROGRAMS], dtype=object)
P_NAME = np.array([p[2] for p in PROGRAMS], dtype=object)
P_DEPT = np.array([p[3] for p in PROGRAMS], dtype=object)
P_W = np.array([p[4] for p in PROGRAMS], float)
P_EFF = np.array([p[5] for p in PROGRAMS])
P_IN = np.array([p[6] for p in PROGRAMS])
PIDX = {c: i for i, c in enumerate(P_CODE)}

ADMISSIONS = [
    ("Opción 1 (ICFES)", 0.74), ("Admisión Ranking Colegio", 0.10), ("Admisión PGA Colegio", 0.05),
    ("Admisión Prueba Virtual", 0.035), ("Examen Internacional - Pregrado", 0.025),
    ("Puntaje ICFES Opción 2", 0.02), ("Transferencia", 0.015), ("Reserva de Cupo", 0.01),
    ("Admisión Open Year", 0.005),
]
SECTIONS = ["CAJA Y BANCOS", "BECAS Y PRESTAMOS EXTERNOS", "BECAS INTERNAS", "BECAS QUIERO ESTUDIAR",
            "PRESTAMOS REEMBOLSABLES", "PRESTAMOS CONDONABLES", "DESCUENTOS",
            "UTILIZACIÓN RECURSOS RECIBIDOS POR ANTICIPADO"]
CAJA, EXT, INT, QUIERO, REEMB, COND, DESC, ANTIC = range(8)
SECTION_P = {  # by stratum group
    "low": [0.10, 0.50, 0.18, 0.14, 0.03, 0.05, 0.00, 0.00],
    "mid": [0.55, 0.20, 0.08, 0.04, 0.06, 0.03, 0.03, 0.01],
    "high": [0.83, 0.03, 0.05, 0.00, 0.03, 0.00, 0.04, 0.02],
}
SECTION_EFF = np.array([0.0, 0.55, -0.9, -1.1, 0.25, 0.35, 0.1, 1.5])
PRINCIPAL = ["RECURSOS PROPIOS", None, "BECAS INTERNAS", "BECAS QUIERO ESTUDIAR", "PRESTAMO UNIVERSIDAD",
             "PRESTAMOS CONDONABLES", "DESCUENTOS", "UTILIZACIÓN RECURSOS RECIBIDOS POR ANTICIPADO"]

# City groups follow the CASE expression in the dashboard query.
CITIES = {
    "BOG": [("BOGOTA D.C.", "BOGOTA D.C.", 0.95), ("CHIA", "CUNDINAMARCA", 0.05)],
    "PRINC": [("MEDELLIN", "ANTIOQUIA", 0.35), ("CALI", "VALLE", 0.30), ("BARRANQUILLA", "ATLANTICO", 0.22),
              ("CARTAGENA", "BOLIVAR", 0.13)],
    "INTER": [(c, d, 1) for c, d in [
        ("BUCARAMANGA", "SANTANDER"), ("PEREIRA", "RISARALDA"), ("MANIZALES", "CALDAS"), ("NEIVA", "HUILA"),
        ("CUCUTA", "NORTE SANTANDER"), ("VILLAVICENCIO", "META"), ("SANTA MARTA", "MAGDALENA"),
        ("MONTERIA", "CORDOBA"), ("VALLEDUPAR", "CESAR"), ("PASTO", "NARIÑO"), ("POPAYAN", "CAUCA"),
        ("TUNJA", "BOYACA"), ("ARMENIA", "QUINDIO")]],
    "SMALL": [(c, d, 1) for c, d in [
        ("ZIPAQUIRA", "CUNDINAMARCA"), ("SOACHA", "CUNDINAMARCA"), ("FUSAGASUGA", "CUNDINAMARCA"),
        ("FACATATIVA", "CUNDINAMARCA"), ("CAJICA", "CUNDINAMARCA"), ("GIRARDOT", "CUNDINAMARCA"),
        ("DUITAMA", "BOYACA"), ("SOGAMOSO", "BOYACA"), ("RIONEGRO", "ANTIOQUIA"), ("ENVIGADO", "ANTIOQUIA"),
        ("PALMIRA", "VALLE"), ("BUGA", "VALLE"), ("TULUA", "VALLE"), ("OCAÑA", "NORTE SANTANDER"),
        ("SAN GIL", "SANTANDER"), ("BARRANCABERMEJA", "SANTANDER"), ("FLORENCIA", "CAQUETA"),
        ("ARAUCA", "ARAUCA"), ("IPIALES", "NARIÑO"), ("PITALITO", "HUILA"), ("ESPINAL", "TOLIMA"),
        ("HONDA", "TOLIMA"), ("LETICIA", "AMAZONAS"), ("SAN ANDRES", "SAN ANDRES")]],
}
CITY_CAT_P = {"BOG": 0.63, "PRINC": 0.05, "INTER": 0.11, "SMALL": 0.21}

NAMES_F = "Valentina Mariana Sofía Isabella Camila Daniela Gabriela Sara Laura Juliana Natalia Paula Andrea Carolina Manuela Lucía Antonia Catalina Alejandra María Luisa Ana Silvana Verónica Lina Diana Tatiana Adriana Marcela Ángela".split()
NAMES_M = "Santiago Sebastián Mateo Nicolás Samuel Daniel Alejandro Juan David Andrés Felipe Camilo Tomás Simón Martín Julián Esteban Miguel Carlos Diego Jorge Luis Pablo Ricardo Óscar Iván Germán Mauricio Rafael Emilio".split()
SURNAMES = "Rodríguez Gómez González Martínez García López Hernández Sánchez Ramírez Pérez Díaz Muñoz Rojas Moreno Jiménez Torres Vargas Castro Gutiérrez Ortiz Álvarez Ruiz Suárez Romero Herrera Medina Castillo Cárdenas Ríos Mendoza Parra Salazar Guerrero Cortés Vega Pineda Acosta Molina Arias Duarte Cabrera Nieto Franco Bernal Quintero Ospina Zapata Mejía Londoño Beltrán".split()
SCHOOL_KIND = ["COLEGIO", "LICEO", "GIMNASIO", "INSTITUTO", "INSTITUCION EDUCATIVA"]
SCHOOL_NAME = "SAN JOSE|LA SALLE|SANTA MARIA|NUEVA GRANADA|LOS ANDES|EL ROSARIO|SAN CARLOS|LA PRESENTACION|SIMON BOLIVAR|ANTONIO NARIÑO|LOS NOGALES|SAN BARTOLOME|LA ENSEÑANZA|EL CARMEN|SANTA ANA|CAMPESTRE|MODERNO|DEL NORTE|LOS PINOS|SAN LUIS|GABRIELA MISTRAL|JOSE CELESTINO MUTIS|FRANCISCO DE PAULA SANTANDER|LA INMACULADA|SAN PEDRO CLAVER|EL BOSQUE|LOS CEREZOS|ALTAMIRA|BILINGÜE REAL|SANTO TOMAS|LA MERCED|RAFAEL POMBO|JORGE ELIECER GAITAN|POLICARPA SALAVARRIETA|SAN FRANCISCO|LOS ALPES|NUEVO HORIZONTE|EL PRADO|CERVANTES|EMILIO VALENZUELA".split("|")


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))


def choice_rows(rng, probs):
    """Vectorised categorical draw, one row of probabilities per item."""
    c = np.cumsum(probs, axis=1)
    u = rng.random(len(probs))[:, None] * c[:, -1:]
    return (u > c).sum(axis=1).clip(0, probs.shape[1] - 1)


def expand(start, n):
    """One row per (student, enrolled semester): student index, semester number, period index."""
    sid = np.repeat(np.arange(len(n)), n)
    t = np.arange(int(n.sum())) - np.repeat(np.cumsum(n) - n, n) + 1
    return sid, t, start[sid] + t - 1


def nint(values, mask=None):
    arr = pd.array(np.asarray(values), dtype="Int64")
    if mask is not None:
        arr[np.asarray(mask)] = pd.NA
    return arr


def arrow_type(s):
    simple = {"int64": pa.int64(), "int32": pa.int32(), "int8": pa.int8(), "uint32": pa.uint32(),
              "float": pa.float32(), "double": pa.float64(), "bool": pa.bool_(),
              "large_string": pa.large_string(), "large_binary": pa.large_binary(),
              "timestamp[ns]": pa.timestamp("ns"), "date32[day]": pa.date32()}
    if s in simple:
        return simple[s]
    m = re.match(r"decimal128\((\d+), (\d+)\)", s)
    return pa.decimal128(int(m.group(1)), int(m.group(2)))


def to_table(df, table):
    cols, fields = [], []
    for name, tstr in SCHEMAS[table]:
        typ = arrow_type(tstr)
        if name not in df.columns:
            arr = pa.nulls(len(df), typ)
        elif pa.types.is_decimal(typ):
            arr = pa.array(np.round(df[name].to_numpy(float), typ.scale), from_pandas=True).cast(typ)
        else:
            arr = pa.Array.from_pandas(df[name], type=typ)
        cols.append(arr)
        fields.append(pa.field(name, typ))
    extra = set(df.columns) - {n for n, _ in SCHEMAS[table]}
    assert not extra, f"{table}: columns not in schema: {extra}"
    return pa.Table.from_arrays(cols, schema=pa.schema(fields))


# ── Schools ─────────────────────────────────────────────────────────────────
def build_schools(rng, n=600):
    cats = rng.choice(list(CITY_CAT_P), size=n, p=[0.55, 0.08, 0.14, 0.23])
    rows, seen = [], set()
    for i, cat in enumerate(cats):
        opts = CITIES[cat]
        w = np.array([o[2] for o in opts], float)
        city, dept, _ = opts[rng.choice(len(opts), p=w / w.sum())]
        name = f"{rng.choice(SCHOOL_KIND)} {rng.choice(SCHOOL_NAME)}"
        dup = sum(1 for k in seen if k[0].startswith(name) and k[1] == city)
        if dup:  # Bogotá has more schools than name combinations
            name = f"{name} SEDE {chr(ord('A') + dup)}"
        seen.add((name, city))
        centre = 347 if cat == "BOG" else 326
        rows.append(dict(cat=cat, city=city, dept=dept, name=name,
                         dane=str(100000000000 + i * 7919 + int(rng.integers(0, 7000))),
                         median=float(np.clip(rng.normal(centre, 36), 215, 430))))
    return pd.DataFrame(rows)


# ── Students ────────────────────────────────────────────────────────────────
def build_students(rng, n_main, schools):
    scale = n_main / 12000
    extra = {"exchange": round(200 * scale), "opye": round(150 * scale),
             "pre2015": round(600 * scale), "nostatus": round(100 * scale)}
    kind = np.array(["main"] * n_main + sum(([k] * v for k, v in extra.items()), []))
    n = len(kind)
    s = pd.DataFrame({"kind": kind})

    # Entry period
    w = np.where(PERIODS[P0:] % 100 == 20, 1.08, 1.0) * rng.uniform(0.88, 1.12, CUR - P0 + 1)
    entry = P0 + rng.choice(CUR - P0 + 1, size=n, p=w / w.sum())
    pre = kind == "pre2015"
    entry[pre] = rng.integers(0, P0, pre.sum())
    kmax = CUR - entry + 1

    # Program the student ends up in
    prog = rng.choice(len(PROGRAMS), size=n, p=P_W / P_W.sum())
    prog[kind == "opye"] = PIDX["OPYE"]

    # Background
    ability = rng.normal(0, 1, n)
    estrato = rng.choice(6, size=n, p=[0.04, 0.10, 0.15, 0.24, 0.21, 0.26]) + 1
    estrato_null = rng.random(n) < 0.01
    sgroup = np.where(estrato <= 2, "low", np.where(estrato == 3, "mid", "high"))

    cat = rng.choice(list(CITY_CAT_P), size=n, p=list(CITY_CAT_P.values()))
    school = np.empty(n, int)
    for c in CITY_CAT_P:
        pool = schools.index[schools.cat == c].to_numpy()
        m = cat == c
        # low strata lean towards schools with lower results
        base = schools["median"].to_numpy()[pool]
        tilt = np.where(estrato[m][:, None] <= 2, np.exp(-(base - 330) / 45), np.exp((base - 330) / 90))
        school[m] = pool[choice_rows(rng, tilt)]
    med = schools["median"].to_numpy()[school]
    school_null = rng.random(n) < 0.025
    icfes = np.clip(np.round(361 + 0.35 * (med - 335) + 24 * ability + rng.normal(0, 14, n)), 200, 500).astype(int)
    icfes_null = rng.random(n) < 0.04
    icfes_sentinel = (rng.random(n) < 0.005) & ~icfes_null

    adm = rng.choice(len(ADMISSIONS), size=n, p=[a[1] for a in ADMISSIONS])
    by_school = adm <= 2
    by_school &= adm >= 1
    ability[by_school] += 0.6
    admission = np.array([a[0] for a in ADMISSIONS], dtype=object)[adm]
    admission[kind == "exchange"] = "Intercambio"

    section = choice_rows(rng, np.array([SECTION_P[g] for g in sgroup]))
    double = (rng.random(n) < np.where(np.isin(P_CODE[prog], ["EDIR", "MEDI", "OPYE"]), 0.03, 0.17))
    wants_switch = rng.random(n) < P_IN[prog]

    # Dropout propensity (log-odds), intercept calibrated in build()
    pandemic = (PERIODS[entry] >= 201920) & (PERIODS[entry] <= 202110)
    fisi_high = (P_CODE[prog] == "FISI") & (ability > 0.3)
    logit = (
        -0.85 * ability
        + np.select([estrato == 1, estrato == 2, estrato == 3], [0.75, 0.5, 0.12], 0.0)
        + SECTION_EFF[section]
        + np.where(by_school, -1.8, 0.0)
        + np.where(med < 340, 0.35, 0.0)
        + np.where(cat != "BOG", 0.3, 0.0)
        + P_EFF[prog]
        + np.where(fisi_high, 2.3, 0.0)
        + np.where(double, -0.7, 0.0)
        + np.where(wants_switch, -0.2, 0.0)
        + np.where(pandemic, 0.45, 0.0)
    )
    # internal scholarships protect low strata in particular (pattern 5)
    logit += np.where((estrato <= 2) & np.isin(section, [INT, QUIERO]), -0.9, 0.0)

    s = s.assign(entry=entry, kmax=kmax, prog=prog, ability=ability, estrato=estrato,
                 estrato_null=estrato_null, cat=cat, school=school, school_null=school_null,
                 icfes=icfes, icfes_null=icfes_null, icfes_sentinel=icfes_sentinel,
                 admission=admission, section=section, double=double, wants_switch=wants_switch,
                 fisi_high=fisi_high, logit=logit)
    # fixed random draws so the intercept search is deterministic
    s["u_drop"] = rng.random(n)
    edir = P_CODE[prog] == "EDIR"
    s_p = np.array([.27, .21, .15, .11, .08, .06, .045, .03, .02, .015, .01])
    s_p_edir = np.array([.45, .30, .15, .06, .04, 0, 0, 0, 0, 0, 0])
    s["s_drop"] = choice_rows(rng, np.where(edir[:, None], s_p_edir, s_p)) + 1
    g = rng.choice(np.arange(8, 14), size=n, p=[.20, .34, .25, .12, .06, .03])
    g = np.where(P_CODE[prog] == "MEDI", rng.integers(12, 15, n), g)
    g += (double & (rng.random(n) < 0.6)).astype(int)
    s["g_grad"] = g
    return s


def resolve_outcomes(s, b0):
    drop = s.u_drop.to_numpy() < sigmoid(b0 + s.logit.to_numpy())
    sd, kmax, g = s.s_drop.to_numpy(), s.kmax.to_numpy(), s.g_grad.to_numpy()
    status = np.where(drop & (sd <= kmax - 2), "DESERTOR",
             np.where(drop & (sd == kmax - 1), "INACTIVO",
             np.where(~drop & (g <= kmax - 1), "GRADUADO", "ACTIVO")))
    nsem = np.where(status == "DESERTOR", sd, np.where(status == "INACTIVO", sd,
            np.where(status == "GRADUADO", g, kmax)))
    return drop, status, nsem


def build(rng, n_main, target):
    schools = build_schools(rng)
    s = build_students(rng, n_main, schools)
    main = (s.kind == "main").to_numpy()
    lo, hi = -8.0, 4.0
    for _ in range(40):
        b0 = (lo + hi) / 2
        _, status, _ = resolve_outcomes(s, b0)
        if (status[main] == "DESERTOR").mean() < target:
            lo = b0
        else:
            hi = b0
    drop, status, nsem = resolve_outcomes(s, b0)
    n = len(s)

    # a few temporary stop-outs among otherwise active students
    stop = (status == "ACTIVO") & ~drop & (s.kmax.to_numpy() >= 3) & (rng.random(n) < 0.02)
    status[stop] = "INACTIVO"
    nsem[stop] -= 1

    left = np.isin(status, ["DESERTOR", "INACTIVO"]) & ~stop
    money = np.isin(s.section.to_numpy(), [EXT, REEMB, ANTIC])
    non_acad = left & (s.fisi_high.to_numpy() | (rng.random(n) < np.where(money, 0.55, 0.22)))
    acad = left & ~non_acad
    # trouble that has not (yet) ended in dropout
    struggling = ~left & ((drop & (rng.random(n) < 0.6)) | (rng.random(n) < 0.075))

    a = s.ability.to_numpy()
    gpa0 = 3.85 + 0.30 * a + rng.normal(0, 0.17, n)
    gpa = np.where(acad, gpa0 - rng.uniform(0.35, 1.2, n), np.where(struggling, gpa0 - rng.uniform(0.3, 1.1, n), gpa0))
    gpa = np.round(np.clip(gpa, 0.8, 5.0), 2)
    appr = 1 - rng.beta(1.3, 11, n) * np.clip(1 - 0.2 * a, 0.5, 1.6)
    appr = np.where(acad, rng.beta(2.2, 1.8, n), np.where(struggling, rng.beta(4, 3, n), appr))
    appr = np.round(np.clip(appr, 0.0, 1.0), 4)

    room = np.maximum(nsem - 1, 0)
    susp = np.minimum(rng.poisson(np.where(acad, 0.55, np.where(struggling, 0.35, 0.004))), np.minimum(room, 4))
    prob = np.minimum(rng.poisson(np.where(acad, 0.7, np.where(struggling, 0.45, 0.02))), np.minimum(room, 4))
    incompl = (rng.random(n) < 0.003).astype(int)

    # Program changes
    switched = s.wants_switch.to_numpy() & (nsem >= 2) & (s.kind.to_numpy() != "opye")
    origin = s.prog.to_numpy().copy()
    cand = np.arange(len(PROGRAMS) - 1)  # everything but OPYE
    for i in np.where(switched)[0]:
        p, r = s.prog.iat[i], rng.random()
        if r < 0.33:
            o = PIDX["EDIR"]
        elif r < 0.41:
            o = PIDX["GOBI"]
        else:
            same = cand[(P_FAC[cand] == P_FAC[p]) & (cand != p) & (P_CODE[cand] != "EDIR")]
            pool = same if len(same) >= 2 and rng.random() < 0.5 else cand[(cand != p) & (P_CODE[cand] != "EDIR")]
            o = rng.choice(pool, p=P_W[pool] / P_W[pool].sum())
        origin[i] = o if o != p else PIDX["EDIR"]
    t_sw = np.where(switched, np.minimum(rng.integers(1, 4, n), nsem - 1), 0)
    # a second, earlier change for a few students
    twice = switched & (t_sw >= 2) & (rng.random(n) < 0.12)
    mid = np.where(twice, rng.choice(cand[:28], size=n), -1)
    twice &= (mid != origin) & (mid != s.prog.to_numpy())
    t_sw1 = np.where(twice, 1, 0)
    grad_delay = switched & (status == "GRADUADO") & (rng.random(n) < 0.5) & (nsem + 1 <= s.kmax.to_numpy() - 1)
    nsem = nsem + grad_delay

    # Graduates who continued into a master's programme (kept via their undergraduate record)
    start_m = s.entry.to_numpy() + nsem + 1
    master = (status == "GRADUADO") & (s.kind.to_numpy() == "main") & (start_m <= CUR) & (rng.random(n) < 0.05)
    n_m = np.where(master, np.minimum(rng.integers(1, 4, n), CUR - start_m + 1), 0)

    s = s.assign(status=status, nsem=nsem, acad=acad, struggling=struggling, gpa=gpa, appr=appr,
                 susp=susp, prob=prob, incompl=incompl, switched=switched, origin=origin, t_sw=t_sw,
                 twice=twice, mid=mid, t_sw1=t_sw1, master=master, start_m=start_m, n_m=n_m)

    # Identity (all invented)
    female = rng.random(n) < 0.47
    s["genero"] = np.where(female, "FEMENINO", "MASCULINO")
    s["nombre1"] = np.where(female, rng.choice(NAMES_F, n), rng.choice(NAMES_M, n))
    s["nombre2"] = np.where(rng.random(n) < 0.55, np.where(female, rng.choice(NAMES_F, n), rng.choice(NAMES_M, n)), None)
    s["apellido1"] = rng.choice(SURNAMES, n)
    s["apellido2"] = rng.choice(SURNAMES, n)
    year, sem = PERIODS[s.entry] // 100, PERIODS[s.entry] % 100 // 10
    seq = s.groupby("entry").cumcount().to_numpy() + 1
    order = rng.permutation(n)                      # codes carry no information about kind
    seq = pd.Series(order).groupby(s.entry.to_numpy()).rank(method="first").astype(int).to_numpy()
    s["codigo"] = year * 100000 + sem * 10000 + seq
    assert s.codigo.is_unique
    plain = s.apellido1.str.normalize("NFKD").str.encode("ascii", "ignore").str.decode("ascii").str.lower()
    s["login"] = s.nombre1.str[0].str.lower().str.normalize("NFKD").str.encode("ascii", "ignore").str.decode("ascii") \
        + "." + plain + (s.codigo % 100000).astype(str)
    s["id_persona"] = [rng.bytes(16) for _ in range(n)]
    age0 = np.clip(np.round(rng.normal(17.6, 1.1, n)), 15, 30).astype(int)
    s["nacimiento"] = pd.to_datetime(dict(year=year - age0, month=rng.integers(1, 13, n), day=rng.integers(1, 29, n)))
    s["edad"] = 2025 - s.nacimiento.dt.year
    ext_tok = np.where(year <= 2018, "ICETEX SER PILO PAGA", np.where(rng.random(n) < 0.7, "GENERACION E", "ICETEX MEDIANO PLAZO"))
    s["principal"] = np.where(s.section == EXT, ext_tok, np.array(PRINCIPAL, dtype=object)[s.section])
    return s, schools


# ── Tables ──────────────────────────────────────────────────────────────────
def table_informacion(s, schools, rng):
    n = len(s)
    last = PERIODS[s.entry + s.nsem - 1]
    sc = schools.iloc[s.school.to_numpy()].reset_index(drop=True)
    no_school = s.school_null.to_numpy()
    icfes = s.icfes.astype(str).to_numpy().astype(object)
    icfes[s.icfes_sentinel.to_numpy()] = "499"
    icfes[s.icfes_null.to_numpy()] = None
    sub = lambda: np.where(s.icfes_null, None, np.clip(np.round(s.icfes / 5 + rng.normal(0, 5, n)), 20, 100).astype(int).astype(str))
    second = rng.choice(np.arange(28), size=n)
    second = np.where(second == s.prog, (second + 1) % 28, second)
    dbl = s.double.to_numpy()
    master = s.master.to_numpy()
    code1 = np.where(master, "M-" + P_CODE[s.prog], P_CODE[s.prog])
    hist = [",".join(sorted({p, "RECURSOS PROPIOS"} if extra else {p}))
            for p, extra in zip(s.principal, rng.random(n) < 0.4)]
    enrolled_now = (last == PERIODS[CUR]) & (s.status == "ACTIVO")
    df = pd.DataFrame({
        "CODIGO_ESTUDIANTE": s.codigo, "PERIODO": last, "LOGIN": s.login,
        "PRIMER_NOMBRE": s.nombre1, "SEGUNDO_NOMBRE": s.nombre2,
        "PRIMER_APELLIDO": s.apellido1, "SEGUNDO_APELLIDO": s.apellido2,
        "TIPO_DOCUMENTO": np.where(s.edad >= 18, "CEDULA DE CIUDADANIA", "TARJETA DE IDENTIDAD"),
        "NUMERO_DOCUMENTO": (9000000000 + np.arange(n) * 37 + 11).astype(str),
        "FECHA_NACIMIENTO": s.nacimiento, "EDAD": s.edad, "GENERO": s.genero,
        "CODIGO_FACULTAD_PROGRAMA_1": P_FAC[s.prog], "CODIGO_DEPARTAMENTO_PROGRAMA_1": P_DEPT[s.prog],
        "CODIGO_PROGRAMA_1": code1,
        "PROGRAMA_1": np.where(master, "Maestría en " + P_NAME[s.prog], P_NAME[s.prog]),
        "NIVEL_PROGRAMA_1": np.where(master, "Magíster", "Pregrado"),
        "CODIGO_FACULTAD_PROGRAMA_2": np.where(dbl, P_FAC[second], ""),
        "CODIGO_DEPARTAMENTO_PROGRAMA_2": np.where(dbl, P_DEPT[second], ""),
        "CODIGO_PROGRAMA_2": np.where(dbl, P_CODE[second], ""),
        "PROGRAMA_2": np.where(dbl, P_NAME[second], None),
        "NIVEL_PROGRAMA_2": np.where(dbl, "Pregrado", "Sin información"),
        "CODIGO_FACULTAD_PROGRAMA_3": "", "CODIGO_DEPARTAMENTO_PROGRAMA_3": "", "CODIGO_PROGRAMA_3": "",
        "NIVEL_PROGRAMA_3": "Sin información",
        "ESTADO_ACADEMICO": np.select([s.nsem == 1, s.susp > 0, s.prob > 0], ["Primíparo", "Suspensión", "Prueba académica"], "Normal"),
        "ESTADO_DISCIPLINARIO": "Activo",
        "MATRICULADO_PERIODO_ACTUAL": np.where(enrolled_now, "SI", "NO"),
        "ULTIMO_PERIODO_MATRICULADO": last.astype(str),
        "_matriculado_en_current_periods": enrolled_now.astype(int),
        "PERIODO_CATALOGO": PERIODS[s.entry].astype(str),
        "PENALIZADO_EXTRACREDITACION": "NO", "PENSUM_REFORMADO": "NO",
        "PROMEDIO_MOVIL": s.gpa, "CREDITOS_MAXIMOS": 20.0, "EXTRACREDITACION": "NO",
        "DANE_COLEGIO": np.where(no_school, None, sc.dane), "NOMBRE_COLEGIO": np.where(no_school, None, sc.name),
        "CIUDAD_COLEGIO": np.where(no_school, None, sc.city), "DEPARTAMENTO_COLEGIO": np.where(no_school, None, sc.dept),
        "PUNTAJE_ICFES": icfes, "PUNTAJE_ICFES_LECTURA_CRITICA": sub(), "PUNTAJE_ICFES_MATEMATICAS": sub(),
        "PUNTAJE_ICFES_CIENCIAS_SOCIALES": sub(), "PUNTAJE_ICFES_CIENCIAS_NATURALES": sub(), "PUNTAJE_ICFES_INGLES": sub(),
        "ESTRATO_SOCIAL": np.where(s.estrato_null, None, s.estrato.astype(str)),
        "TIPO_ADMISION": s.admission,
        "PRIMER_NOMBRE_IDENTITARIO": s.nombre1, "SEGUNDO_NOMBRE_IDENTITARIO": s.nombre2,
        "PRIMER_APELLIDO_IDENTITARIO": s.apellido1, "SEGUNDO_APELLIDO_IDENTITARIO": s.apellido2,
        "CORREO_PERSONAL": s.login + "@example.com",
        "CIUDAD_RESIDENCIA": "BOGOTA D.C.", "DEPARTAMENTO_RESIDENCIA": "BOGOTA D.C.", "PAIS_RESIDENCIA": "COLOMBIA",
        "CODIGOS_FACULTADES": P_FAC[s.prog],
        "NUMERO_PRUEBAS_ACADEMICAS": s.prob, "PERIODOS_PRUEBAS_ACADEMICAS": "",
        "NUMERO_INCOMPLETOS_TOTALES": s.incompl, "PERIODOS_INCOMPLETOS_TOTALES": "",
        "NUMERO_RETIROS_TOTALES": 0, "PERIODOS_RETIROS_TOTALES": "",
        "NUMERO_SUSPENSIONES_ACADEMICAS": s.susp, "PERIODOS_SUSPENSIONES_ACADEMICAS": "",
        "GRADUADO_PR": np.where(s.status == "GRADUADO", "SI", "NO"),
        "GRADUADO_PR_PROGRAMAS": np.where(s.status == "GRADUADO", P_CODE[s.prog], None),
        "GRADUADO_ES": "NO", "GRADUADO_MA": "NO", "GRADUADO_DO": "NO",
        "FINANCIAMIENTO_HISTORICO": hist, "FINANCIAMIENTO_PRINCIPAL_ACTUAL": s.principal,
        "CREDITOS_PROMEDIO_PONDERADO_SEMESTRE": np.round(rng.normal(17, 1.5, n), 1),
    })
    return df


def program_path(s, sid, t):
    """Program index of each enrolment row, following transfers."""
    prog = s.prog.to_numpy()[sid]
    first = np.where(s.twice.to_numpy()[sid] & (t > s.t_sw1.to_numpy()[sid]), s.mid.to_numpy()[sid], s.origin.to_numpy()[sid])
    return np.where(s.switched.to_numpy()[sid] & (t <= s.t_sw.to_numpy()[sid]), first, prog)


def long_tables(s, rng):
    n = len(s)
    sid, t, pidx = expand(s.entry.to_numpy(), s.nsem.to_numpy())
    N, per = len(sid), PERIODS[pidx]
    nsem, frac = s.nsem.to_numpy()[sid], t / s.nsem.to_numpy()[sid]
    lastrow = t == nsem
    code, login, idp = s.codigo.to_numpy()[sid], s.login.to_numpy()[sid], s.id_persona.to_numpy()[sid]
    acad, strug = s.acad.to_numpy()[sid], s.struggling.to_numpy()[sid]

    # ── historial ──
    slope = np.where(acad, 0.45, np.where(strug, 0.2, rng.normal(0, 0.12, n)[sid]))
    pga = np.clip(s.gpa.to_numpy()[sid] + slope * (1 - frac) + rng.normal(0, 0.07, N) * ~lastrow, 0, 5)
    ap = np.clip(s.appr.to_numpy()[sid] + np.where(acad | strug, 0.18, 0.0) * (1 - frac) + rng.normal(0, 0.03, N) * ~lastrow, 0, 1)
    load = np.round(rng.normal(17, 1.4, n)).clip(12, 21)[sid]
    att = load * t
    aprob = np.round(att * ap)
    reprob = np.round((att - aprob) * 0.7)
    retir = att - aprob - reprob
    h = pd.DataFrame({
        "PERIODO": per, "CODIGO_ESTUDIANTE": code, "PGA": np.round(pga, 2),
        "PROMEDIO_SEMESTRAL": np.round(np.clip(pga + rng.normal(0, 0.25, N), 0, 5), 2),
        "CREDITOS_PGA": att, "DESCRIPCION_NIVEL_PROGRAMA": "Pregrado",
        "CREDITOS_APROBADOS": aprob, "CREDITOS_REPROBADOS": reprob, "CREDITOS_INCOMPLETOS": 0.0,
        "CREDITOS_RETIRADOS": retir, "CREDITOS_PENDIENTES": 0.0, "CREDITOS_HOMOLOGADOS": 0.0,
        "PORCENTAJE_CREDITOS_APROBADOS": np.round(ap, 4), "TOTAL_SEMESTRES_MATRICULADOS": t.astype(float),
        "MATERIA_POR_TERCERA_VEZ": np.where((acad | strug) & (t >= 3) & (rng.random(N) < 0.15), "SI", "NO"),
    })
    for c in ["APROBADOS", "REPROBADOS", "RETIRADOS"]:
        d = h.groupby("CODIGO_ESTUDIANTE")[f"CREDITOS_{c}"].diff().fillna(h[f"CREDITOS_{c}"]).clip(lower=0)
        h[f"CREDITOS_{c}_SEMESTRE"] = d
    for c in ["INCOMPLETOS", "PENDIENTES", "HOMOLOGADOS"]:
        h[f"CREDITOS_{c}_SEMESTRE"] = 0.0
    h["PORCENTAJE_CREDITOS_APROBADOS_SEMESTRE"] = np.round((h.CREDITOS_APROBADOS_SEMESTRE / load).clip(0, 1), 4)

    # ── estados académicos ──
    cum = lambda x: np.round(x.to_numpy()[sid] * frac ** 2).astype(int)
    susp, prob = cum(s.susp), cum(s.prob)
    estado = np.select([t == 1, np.r_[0, np.diff(susp)] * (t > 1) > 0, np.r_[0, np.diff(prob)] * (t > 1) > 0],
                       ["Primíparo", "Suspensión", "Prueba académica"], "Normal")
    path = program_path(s, sid, t)
    e = pd.DataFrame({
        "PERIODO": per, "CODIGO_ESTUDIANTE": code, "LOGIN": login,
        "SEMESTRE_SEGUN_CREDITOS": aprob / 17.0, "MATRICULADO_PERIODO_ACTUAL": "SI",
        "ESTADO_ACADEMICO": estado, "ESTADO_DISCIPLINARIO": "Activo",
        "CODIGO_PROGRAMA_1": P_CODE[path], "PROGRAMA_1": P_NAME[path], "NIVEL_PROGRAMA_1": "Pregrado",
        "CODIGO_PROGRAMA_2": "", "NIVEL_PROGRAMA_2": "Sin información",
        "CODIGO_PROGRAMA_3": "", "NIVEL_PROGRAMA_3": "Sin información",
        "ESTADO_RETIRO": "EL", "DESCRIPCION_ESTADO_RETIRO": "HABILITADO PARA INSCRIBIRSE",
        "REINTEGRO_REINGRESO": "N/A", "SUSPENSION_DISCIPLINARIA": 0,
        "ESTADO_ACADEMICO_INICIAL": estado, "PERIODO_ESTADO_ACADEMICO_INICIAL": per,
        "ESTADO_ACADEMICO_FINAL": np.where(estado == "Primíparo", "Normal", estado),
        "PERIODO_ESTADO_ACADEMICO_FINAL": per,
        "ENTRA_A_SUSPENSION": estado == "Suspensión", "ENTRA_A_PRUEBA_ACADEMICA": estado == "Prueba académica",
        "SUSPENSIONES_ACUMULADAS": susp, "PRUEBAS_ACADEMICAS_ACUMULADAS": prob,
        "SUSPENSIONES_ULTIMOS_4_PERIODOS": np.minimum(susp, 3), "PRUEBAS_ACADEMICAS_ULTIMOS_4_PERIODOS": np.minimum(prob, 4),
        "INCOMPLETOS_TOTALES_ACUMULADOS": s.incompl.to_numpy()[sid] * lastrow, "SUSPENSIONES_DISCIPLINARIAS": 0,
    })

    # ── financiamiento ──
    sec = s.section.to_numpy()[sid]
    late = (rng.random(n) < 0.10)[sid] & (frac <= 0.5)        # some started paying out of pocket
    sec_t = np.where(late, CAJA, sec)
    principal = np.where(late, "RECURSOS PROPIOS", s.principal.to_numpy()[sid])
    yr = per // 100
    f = pd.DataFrame({
        "PERIODO": per, "CODIGO_ESTUDIANTE": code, "TIPO_FINANCIAMIENTO_ESPECIFICO": principal,
        "FECHA_AFECTACION": pd.to_datetime(dict(year=yr, month=np.where(per % 100 == 10, 1, 7), day=rng.integers(5, 28, N))),
        "TIPO_SECCION": np.array(SECTIONS, dtype=object)[sec_t], "CONCEPTO_MATRICULA": "MATRICULA PREGRADO",
        "PORCENTAJE_APORTE_ITEM": 1.0,
        "TOTAL_PAGADO": -np.round((14e6 + (yr - 2012) * 0.75e6) * rng.uniform(0.85, 1.05, N), -3),
        "RANKING": 1, "DESCRIPCION_NIVEL_PROGRAMA_1": "PREGRADO",
        "TIPO_FINANCIAMIENTO_PRINCIPAL_SEMESTRE": principal, "TIPO_FINANCIAMIENTO_PRINCIPAL": principal,
        "TIPO_MATRICULA_SEMESTRE": "COMPLETA_PREGRADO", "ID_PERSONA": idp,
    })

    # ── matriculados ──
    dbl = s.double.to_numpy()[sid] & (t >= 3)
    m = pd.DataFrame({
        "PERIODO": per.astype(str), "CODIGO_ESTUDIANTE": code.astype(str), "ID_PERSONA": idp,
        "PRIMER_NOMBRE": s.nombre1.to_numpy()[sid], "SEGUNDO_NOMBRE": s.nombre2.to_numpy()[sid],
        "PRIMER_APELLIDO": s.apellido1.to_numpy()[sid], "SEGUNDO_APELLIDO": s.apellido2.to_numpy()[sid],
        "GENERO": s.genero.to_numpy()[sid], "MATRICULADO_PERIODO_ACTUAL": "SI",
        "FECHA_NACIMIENTO": s.nacimiento.to_numpy()[sid], "EDAD": (yr - s.nacimiento.dt.year.to_numpy()[sid]),
        "NACIONALIDAD": "COLOMBIANA",
        "CODIGO_NIVEL_PROGRAMA_1": "PR", "NIVEL_PROGRAMA_1": "PREGRADO",
        "CODIGO_FACULTAD_PROGRAMA_1": P_FAC[path], "FACULTAD_PROGRAMA_1": pd.Series(P_FAC[path]).map(FACULTIES).to_numpy(),
        "CODIGO_DEPARTAMENTO_PROGRAMA_1": P_DEPT[path], "CODIGO_PROGRAMA_1": P_CODE[path], "PROGRAMA_1": P_NAME[path],
        "NIVEL_PROGRAMA_2": np.where(dbl, "PREGRADO", None),
        "LOGIN": login, "CORREO_UNIANDES": login + "@example.com", "PAIS": "COLOMBIA",
        "SSC": aprob / 17.0, "SUSPENSION_DISCIPLINARIA": 0,
        "DESC_ESTADO_ACADEMICO": estado, "DESC_TIPO_ADMISION": s.admission.to_numpy()[sid],
        "PERIODO_CATALOGO": PERIODS[s.entry.to_numpy()[sid]].astype(str),
        "PROMEDIO_MOVIL": pga, "CREDITOS_MAXIMOS": 20.0, "CREDITOS_INSCRITOS": load.astype(int),
        "ESTUDIANTE_NUEVO": np.where(t == 1, "SI", "NO"), "PROMEDIO_ACUMULADO": pga,
        "LLAVE_PERIODO_CODIGO": np.char.add(np.char.add(per.astype(str), "-"), code.astype(str)),
        "CODIGO_FACULTAD": P_FAC[path], "ESTADO_ESTUDIANTE": "ACTIVO",
        "CREDITO_APROBADO_GLOBAL": aprob,
    })

    # ── deserción ──
    base = pd.DataFrame({"sid": sid, "pidx": pidx, "ESTATUS_ESTUDIANTE": "ACTIVO", "inact": 0})
    st, end = s.status.to_numpy(), (s.entry + s.nsem).to_numpy()
    tails = []
    g = np.where(st == "GRADUADO")[0]
    tails.append(pd.DataFrame({"sid": g, "pidx": end[g], "ESTATUS_ESTUDIANTE": "GRADUADO", "inact": 0}))
    i = np.where(np.isin(st, ["INACTIVO", "DESERTOR"]))[0]
    tails.append(pd.DataFrame({"sid": i, "pidx": end[i], "ESTATUS_ESTUDIANTE": "INACTIVO", "inact": 1}))
    d = np.where(st == "DESERTOR")[0]
    cnt = np.minimum(CUR - end[d], 4)
    rs, rt, rp = expand(end[d] + 1, cnt)
    tails.append(pd.DataFrame({"sid": d[rs], "pidx": rp, "ESTATUS_ESTUDIANTE": "DESERTOR", "inact": rt + 1}))
    des = pd.concat([base] + tails, ignore_index=True)
    des = des[s.kind.to_numpy()[des.sid] != "nostatus"]       # students without a recorded status
    ds = des.sid.to_numpy()
    grad, tail = st[ds] == "GRADUADO", des.inact.to_numpy() > 0
    active = des.ESTATUS_ESTUDIANTE.to_numpy() == "ACTIVO"
    dz = pd.DataFrame({
        "CODIGO_ESTUDIANTE": s.codigo.to_numpy()[ds], "PERIODO": PERIODS[des.pidx.to_numpy()], "TRAYECTORIA": 1,
        "NIVEL_ACADEMICO": "Pregrado",
        "PERIODO_GRADUACION": nint(PERIODS[np.minimum(end[ds], CUR)], ~grad),
        "CODIGO_PROGRAMA_GRADUACION": np.where(grad, P_CODE[s.prog.to_numpy()[ds]], None),
        "REGISTRA_MATERIAS": active.astype(int), "REGISTRA_PAGO_MATRICULA": active.astype(int),
        "ES_GRADUADO": (des.ESTATUS_ESTUDIANTE.to_numpy() == "GRADUADO").astype(int),
        "AUSENTE_EN_PERIODO": tail.astype(int), "PERIODOS_INACTIVOS_CONSECUTIVOS": des.inact.to_numpy(),
        "PERIODO_INICIO_INACTIVIDAD": nint(PERIODS[np.minimum(end[ds], CUR)], ~tail),
        "NUMERO_VECES_INACTIVO": tail.astype(int),
        "NUMERO_VECES_DESERTOR": (des.ESTATUS_ESTUDIANTE.to_numpy() == "DESERTOR").astype(int),
        "ESTATUS_ESTUDIANTE": des.ESTATUS_ESTUDIANTE.to_numpy(), "ID_PERSONA": s.id_persona.to_numpy()[ds],
    })

    # ── transferencias ──
    rows = []
    for which, t_col, new_of, old_of in [("last", "t_sw", lambda x: x.prog, lambda x: np.where(x.twice, x.mid, x.origin)),
                                         ("first", "t_sw1", lambda x: x.mid, lambda x: x.origin)]:
        x = s[s.switched] if which == "last" else s[s.twice]
        new, old = np.asarray(new_of(x)), np.asarray(old_of(x))
        rows.append(pd.DataFrame({
            "ID_PERSONA": x.id_persona.to_numpy(), "PERIODO": PERIODS[x.entry + x[t_col]].astype(str),
            "CODIGO_ESTUDIANTE": x.codigo.astype(str).to_numpy(), "PIDM": (x.codigo % 1000000).to_numpy(),
            "CODIGO_NIVEL_PROGRAMA_1": "PR", "NIVEL_PROGRAMA_1": "PREGRADO",
            "CODIGO_PROGRAMA_1": P_CODE[new], "PROGRAMA_1": P_NAME[new],
            "CODIGO_FACULTAD_PROGRAMA_1": P_FAC[new], "FACULTAD_PROGRAMA_1": pd.Series(P_FAC[new]).map(FACULTIES).to_numpy(),
            "CODIGO_DEPARTAMENTO_PROGRAMA_1": P_DEPT[new],
            "NIVEL_PROGRAMA_ANTERIOR": "PR", "DESCRIPCION_NIVEL_PROGRAMA_ANTERIOR": "PREGRADO",
            "PROGRAMA_ANTERIOR": P_CODE[old], "DESCRIPCION_PROGRAMA_ANTERIOR": P_NAME[old],
            "CODIGO_FACULTAD_PROGRAMA_ANTERIOR": P_FAC[old],
            "DESCRIPCION_FACULTAD_PROGRAMA_ANTERIOR": pd.Series(P_FAC[old]).map(FACULTIES).to_numpy(),
            "CODIGO_DEPARTAMENTO_PROGRAMA_ANTERIOR": P_DEPT[old],
            "CODIGO_SOBRE_PASO": ":", "CODIGO_TIPO_ADMISION": "TI", "DESCRIPCION_TIPO_ADMISION": "TRANSFERENCIA INTERNA",
        }))
    tr = pd.concat(rows, ignore_index=True)
    return h, e, f, m, dz, tr


def later_levels(s, rng, n_post):
    """Rows above undergraduate level: master's periods of former undergraduates, plus
    students who never were undergraduates (dropped by the dashboard's scope filter)."""
    # former undergraduates
    a = s[s.master].reset_index(drop=True)
    seg = [dict(code=a.codigo.to_numpy(), login=a.login.to_numpy(), idp=a.id_persona.to_numpy(),
                start=a.start_m.to_numpy(), n=a.n_m.to_numpy(), prog=a.prog.to_numpy(),
                level=np.full(len(a), "Magíster"), susp=a.susp.to_numpy(), prob=a.prob.to_numpy())]
    # postgraduate-only / continuing education
    lv = rng.choice(["Magíster", "Especialización", "Educación continua", "Extensión"], n_post, p=[.47, .27, .14, .12])
    start = rng.integers(P0, CUR + 1, n_post)
    npost = np.minimum(np.where(np.isin(lv, ["Educación continua", "Extensión"]), 1, rng.integers(1, 5, n_post)), CUR - start + 1)
    codes = PERIODS[start] // 100 * 100000 + 90000 + np.arange(n_post)
    seg.append(dict(code=codes, login=np.array([f"p.posgrado{c % 100000}" for c in codes], dtype=object),
                    idp=np.array([rng.bytes(16) for _ in range(n_post)], dtype=object), start=start, n=npost,
                    prog=rng.choice(28, n_post, p=P_W[:28] / P_W[:28].sum()), level=lv,
                    susp=np.zeros(n_post, int), prob=np.zeros(n_post, int)))
    out = {k: [] for k in "hefmd"}
    upper = {"Magíster": "MAGISTER", "Especialización": "ESPECIALIZACION", "Educación continua": "EDUCACION CONTINUA", "Extensión": "EXTENSION"}
    pre = {"Magíster": "M-", "Especialización": "E-", "Educación continua": "C-", "Extensión": "X-"}
    for g in seg:
        sid, t, pidx = expand(g["start"], g["n"])
        N, per = len(sid), PERIODS[pidx]
        code, lvl, prog = g["code"][sid], g["level"][sid], g["prog"][sid]
        pcode = pd.Series(lvl).map(pre).to_numpy() + P_CODE[prog]
        pga = np.round(np.clip(rng.normal(4.2, 0.3, N), 0, 5), 2)
        out["h"].append(pd.DataFrame({
            "PERIODO": per, "CODIGO_ESTUDIANTE": code, "PGA": pga, "PROMEDIO_SEMESTRAL": pga, "CREDITOS_PGA": 8.0 * t,
            "DESCRIPCION_NIVEL_PROGRAMA": lvl, "CREDITOS_APROBADOS": 8.0 * t, "CREDITOS_REPROBADOS": 0.0,
            "CREDITOS_INCOMPLETOS": 0.0, "CREDITOS_RETIRADOS": 0.0, "CREDITOS_PENDIENTES": 0.0, "CREDITOS_HOMOLOGADOS": 0.0,
            "PORCENTAJE_CREDITOS_APROBADOS": 1.0, "TOTAL_SEMESTRES_MATRICULADOS": t.astype(float), "MATERIA_POR_TERCERA_VEZ": "N/A",
            "CREDITOS_APROBADOS_SEMESTRE": 8.0, "CREDITOS_REPROBADOS_SEMESTRE": 0.0, "CREDITOS_INCOMPLETOS_SEMESTRE": 0.0,
            "CREDITOS_RETIRADOS_SEMESTRE": 0.0, "CREDITOS_PENDIENTES_SEMESTRE": 0.0, "CREDITOS_HOMOLOGADOS_SEMESTRE": 0.0,
            "PORCENTAJE_CREDITOS_APROBADOS_SEMESTRE": 1.0}))
        out["e"].append(pd.DataFrame({
            "PERIODO": per, "CODIGO_ESTUDIANTE": code, "LOGIN": g["login"][sid], "SEMESTRE_SEGUN_CREDITOS": t.astype(float),
            "MATRICULADO_PERIODO_ACTUAL": "SI", "ESTADO_ACADEMICO": "Primíparo de postgrado", "ESTADO_DISCIPLINARIO": "Activo",
            "CODIGO_PROGRAMA_1": pcode, "NIVEL_PROGRAMA_1": lvl, "CODIGO_PROGRAMA_2": "", "NIVEL_PROGRAMA_2": "Sin información",
            "CODIGO_PROGRAMA_3": "", "NIVEL_PROGRAMA_3": "Sin información", "ESTADO_RETIRO": "EL",
            "DESCRIPCION_ESTADO_RETIRO": "HABILITADO PARA INSCRIBIRSE", "REINTEGRO_REINGRESO": "N/A", "SUSPENSION_DISCIPLINARIA": 0,
            "ESTADO_ACADEMICO_INICIAL": "Primíparo de postgrado", "PERIODO_ESTADO_ACADEMICO_INICIAL": per,
            "ESTADO_ACADEMICO_FINAL": "Normal", "PERIODO_ESTADO_ACADEMICO_FINAL": per,
            "ENTRA_A_SUSPENSION": False, "ENTRA_A_PRUEBA_ACADEMICA": False,
            "SUSPENSIONES_ACUMULADAS": g["susp"][sid], "PRUEBAS_ACADEMICAS_ACUMULADAS": g["prob"][sid],
            "SUSPENSIONES_ULTIMOS_4_PERIODOS": 0, "PRUEBAS_ACADEMICAS_ULTIMOS_4_PERIODOS": 0,
            "INCOMPLETOS_TOTALES_ACUMULADOS": 0, "SUSPENSIONES_DISCIPLINARIAS": 0}))
        out["f"].append(pd.DataFrame({
            "PERIODO": per, "CODIGO_ESTUDIANTE": code, "TIPO_FINANCIAMIENTO_ESPECIFICO": "RECURSOS PROPIOS",
            "FECHA_AFECTACION": pd.to_datetime(dict(year=per // 100, month=np.where(per % 100 == 10, 1, 7), day=15)),
            "TIPO_SECCION": "CAJA Y BANCOS", "CONCEPTO_MATRICULA": "MATRICULA POSGRADO", "PORCENTAJE_APORTE_ITEM": 1.0,
            "TOTAL_PAGADO": -np.round(rng.uniform(9e6, 16e6, N), -3), "RANKING": 1,
            "DESCRIPCION_NIVEL_PROGRAMA_1": pd.Series(lvl).map(upper).to_numpy(),
            "TIPO_FINANCIAMIENTO_PRINCIPAL_SEMESTRE": "RECURSOS PROPIOS", "TIPO_FINANCIAMIENTO_PRINCIPAL": "RECURSOS PROPIOS",
            "TIPO_MATRICULA_SEMESTRE": "COMPLETA_MAESTRIA", "ID_PERSONA": g["idp"][sid]}))
        out["m"].append(pd.DataFrame({
            "PERIODO": per.astype(str), "CODIGO_ESTUDIANTE": code.astype(str), "ID_PERSONA": g["idp"][sid],
            "MATRICULADO_PERIODO_ACTUAL": "SI", "CODIGO_NIVEL_PROGRAMA_1": pd.Series(lvl).map(pre).str[0].to_numpy() + "A",
            "NIVEL_PROGRAMA_1": pd.Series(lvl).map(upper).to_numpy(), "CODIGO_FACULTAD_PROGRAMA_1": P_FAC[prog],
            "FACULTAD_PROGRAMA_1": pd.Series(P_FAC[prog]).map(FACULTIES).to_numpy(),
            "CODIGO_DEPARTAMENTO_PROGRAMA_1": P_DEPT[prog], "CODIGO_PROGRAMA_1": pcode, "LOGIN": g["login"][sid],
            "CODIGO_FACULTAD": P_FAC[prog], "ESTADO_ESTUDIANTE": "ACTIVO"}))
        keep = np.isin(lvl, ["Magíster", "Especialización"])
        out["d"].append(pd.DataFrame({
            "CODIGO_ESTUDIANTE": code, "PERIODO": per, "TRAYECTORIA": 2, "NIVEL_ACADEMICO": lvl,
            "REGISTRA_MATERIAS": 1, "REGISTRA_PAGO_MATRICULA": 1, "ES_GRADUADO": 0, "AUSENTE_EN_PERIODO": 0,
            "PERIODOS_INACTIVOS_CONSECUTIVOS": 0, "NUMERO_VECES_INACTIVO": 0, "NUMERO_VECES_DESERTOR": 0,
            "ESTATUS_ESTUDIANTE": "ACTIVO", "ID_PERSONA": g["idp"][sid]})[keep])
    post = seg[1]
    last = PERIODS[post["start"] + post["n"] - 1]
    info = pd.DataFrame({
        "CODIGO_ESTUDIANTE": post["code"], "PERIODO": last, "LOGIN": post["login"],
        "PRIMER_NOMBRE": rng.choice(NAMES_F + NAMES_M, n_post), "PRIMER_APELLIDO": rng.choice(SURNAMES, n_post),
        "SEGUNDO_APELLIDO": rng.choice(SURNAMES, n_post), "TIPO_DOCUMENTO": "CEDULA DE CIUDADANIA",
        "GENERO": rng.choice(["FEMENINO", "MASCULINO"], n_post),
        "CODIGO_FACULTAD_PROGRAMA_1": P_FAC[post["prog"]], "CODIGO_DEPARTAMENTO_PROGRAMA_1": P_DEPT[post["prog"]],
        "CODIGO_PROGRAMA_1": pd.Series(post["level"]).map(pre).to_numpy() + P_CODE[post["prog"]],
        "NIVEL_PROGRAMA_1": post["level"], "CODIGO_FACULTAD_PROGRAMA_2": "", "CODIGO_DEPARTAMENTO_PROGRAMA_2": "",
        "CODIGO_PROGRAMA_2": "", "NIVEL_PROGRAMA_2": "Sin información", "CODIGO_FACULTAD_PROGRAMA_3": "",
        "CODIGO_DEPARTAMENTO_PROGRAMA_3": "", "CODIGO_PROGRAMA_3": "", "NIVEL_PROGRAMA_3": "Sin información",
        "ESTADO_ACADEMICO": "Primíparo de postgrado", "ESTADO_DISCIPLINARIO": "Activo",
        "MATRICULADO_PERIODO_ACTUAL": np.where(last == PERIODS[CUR], "SI", "NO"),
        "ULTIMO_PERIODO_MATRICULADO": last.astype(str), "_matriculado_en_current_periods": (last == PERIODS[CUR]).astype(int),
        "PERIODO_CATALOGO": PERIODS[post["start"]].astype(str), "PENALIZADO_EXTRACREDITACION": "NO", "PENSUM_REFORMADO": "NO",
        "PROMEDIO_MOVIL": 4.2, "CREDITOS_MAXIMOS": 12.0, "EXTRACREDITACION": "NO",
        "TIPO_ADMISION": np.where(np.isin(post["level"], ["Educación continua", "Extensión"]), "Extensión Universitaria", "Posgrado"),
        "CODIGOS_FACULTADES": P_FAC[post["prog"]], "NUMERO_PRUEBAS_ACADEMICAS": 0, "PERIODOS_PRUEBAS_ACADEMICAS": "",
        "NUMERO_INCOMPLETOS_TOTALES": 0, "PERIODOS_INCOMPLETOS_TOTALES": "", "NUMERO_RETIROS_TOTALES": 0,
        "PERIODOS_RETIROS_TOTALES": "", "NUMERO_SUSPENSIONES_ACADEMICAS": 0, "PERIODOS_SUSPENSIONES_ACADEMICAS": "",
        "CREDITOS_PROMEDIO_PONDERADO_SEMESTRE": 8.0,
    })
    return {k: pd.concat(v, ignore_index=True) for k, v in out.items()}, info


def table_icfes(schools, rng):
    rows = []
    for year in (20191, 20201, 20211, 20221):
        med = np.round(schools["median"] + rng.normal(0, 6, len(schools)))
        rows.append(pd.DataFrame({
            "periodo": year, "cole_depto_ubicacion": schools.dept, "cole_mcpio_ubicacion": schools.city,
            "cole_nombre_sede": schools.name + " - SEDE PRINCIPAL", "cole_cod_dane_establecimiento": schools.dane,
            "cole_cod_dane_sede": schools.dane, "punt_global_avg": np.round(med + rng.normal(0, 4, len(schools)), 2),
            "punt_global_median": med, "estrato_avg": np.round(np.clip((schools["median"] - 230) / 40 + rng.normal(0, 0.4, len(schools)), 1, 6), 2),
        }))
    df = pd.concat(rows, ignore_index=True)
    df["estrato_median"] = df.estrato_avg.round()
    return df


# ── Output ──────────────────────────────────────────────────────────────────
LOGICAL = {
    "informacion": "informacion_actual_estudiante@3.parquet",
    "historial": "historial_rendimiento_academico_estudiante.parquet",
    "desercion": "historial_desercion_estudiante.parquet",
    "estados_academicos": "historial_estados_academicos_estudiante@2.parquet",
    "transferencias": "Transferencias_Internas.parquet",
    "financiamiento": "informacion_financiera_estudiante.parquet",
    "matriculados": "Info_Matriculados.parquet",
    "icfes": "icfes_avg@1.csv",
}


def attachment_names(notebook):
    """File name each notebook expects on disk, read from its FileAttachment map."""
    files = sorted((ROOT / "src/vendor" / notebook).glob("9113f265bcb4226d@*.js"))
    found = {}
    for path in files:
        found.update(re.findall(r'\["([^"]+)",\s*\{url: new URL\("\./files/([^"]+)"', path.read_text(encoding="utf-8")))
    return {t: found[name] for t, name in LOGICAL.items() if name in found}


def write_all(tables, icfes, out):
    for notebook in ("parallel-sets", "icicle"):
        names = attachment_names(notebook) or (LOGICAL if notebook == "parallel-sets" else {})
        folder = out / notebook / "files"
        folder.mkdir(parents=True, exist_ok=True)
        for t, fname in names.items():
            if t == "icfes":
                icfes.to_csv(folder / fname, index=False)
            else:
                pq.write_table(tables[t], folder / fname, compression="zstd")
        size = sum(p.stat().st_size for p in folder.iterdir()) / 1e6
        print(f"  {folder.relative_to(out.parent)}: {len(names)} files, {size:.1f} MB")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--students", type=int, default=12000, help="students left after the dashboard's filters")
    ap.add_argument("--dropout", type=float, default=0.15, help="target share of DESERTOR among them")
    ap.add_argument("--seed", type=int, default=2026)
    ap.add_argument("--out", type=Path, default=ROOT / "src" / "vendor")
    args = ap.parse_args()
    rng = np.random.default_rng(args.seed)

    s, schools = build(rng, args.students, args.dropout)
    info = table_informacion(s, schools, rng)
    h, e, f, m, d, tr = long_tables(s, rng)
    n_post = round(950 * args.students / 12000)
    later, info_post = later_levels(s, rng, n_post)
    frames = {
        "informacion": pd.concat([info, info_post], ignore_index=True).sample(frac=1, random_state=args.seed),
        "historial": pd.concat([h, later["h"]], ignore_index=True),
        "estados_academicos": pd.concat([e, later["e"]], ignore_index=True),
        "financiamiento": pd.concat([f, later["f"]], ignore_index=True),
        "matriculados": pd.concat([m, later["m"]], ignore_index=True),
        "desercion": pd.concat([d, later["d"]], ignore_index=True),
        "transferencias": tr,
    }
    tables = {}
    print("Rows written")
    for name, df in frames.items():
        tables[name] = to_table(df.reset_index(drop=True), name)
        print(f"  {name:20s} {len(df):>8,}")
    icfes = table_icfes(schools, rng)
    print(f"  {'icfes':20s} {len(icfes):>8,}")
    write_all(tables, icfes, args.out)

    k = s[s.kind == "main"]
    print(f"\nStudents kept by the dashboard filters: {len(k):,} of {len(frames['informacion']):,}")
    print(k.status.value_counts(normalize=True).mul(100).round(1).to_string())


if __name__ == "__main__":
    main()
