import define1 from "./d652edf3d4a78e1b@594.js";
import define2 from "./fd998ce361f7bda3@994.js";

async function _db(DuckDBClient,FileAttachment){return(
await DuckDBClient.of({
  informacion: FileAttachment("informacion_actual_estudiante@3.parquet"),
  historial: FileAttachment(
    "historial_rendimiento_academico_estudiante.parquet"
  ),
  desercion: FileAttachment("historial_desercion_estudiante.parquet"),
  icfes: FileAttachment("icfes_avg@1.csv"),
  estados_academicos: FileAttachment(
    "historial_estados_academicos_estudiante@2.parquet"
  ),
})
)}

function _parallelsetData(divIcfes,cantSemestres,__query,db,invalidation){return(
__query.sql(db,invalidation,"db")`WITH recentDesercion AS (
    SELECT
      CODIGO_ESTUDIANTE,
      ESTATUS_ESTUDIANTE,
      CAST(PERIODO AS INTEGER) AS PERIODO_DESERCION
    FROM (
      SELECT
        CODIGO_ESTUDIANTE,
        ESTATUS_ESTUDIANTE,
        PERIODO,
        ROW_NUMBER() OVER (
          PARTITION BY CODIGO_ESTUDIANTE
          ORDER BY CAST(PERIODO AS INTEGER) DESC
        ) AS rn
      FROM desercion
    ) t
    WHERE rn = 1
  ),

  historialUltimo AS (
    SELECT
      CODIGO_ESTUDIANTE,
      PGA,
      CAST(PERIODO AS INTEGER) AS ULTIMO_PERIODO_HISTORIAL,
      MIN(CAST(PERIODO AS INTEGER)) OVER (
        PARTITION BY CODIGO_ESTUDIANTE
      ) AS PRIMER_PERIODO_HISTORIAL,   -- ← new column
      TOTAL_SEMESTRES_MATRICULADOS,
      PORCENTAJE_CREDITOS_APROBADOS,
      ROW_NUMBER() OVER (
        PARTITION BY CODIGO_ESTUDIANTE
        ORDER BY CAST(PERIODO AS INTEGER) DESC
      ) AS rn
    FROM historial
  ),

  -- =========================
  -- INFORMACION (sin normalización)
  -- =========================
  info AS (
    SELECT
      *
    FROM informacion
  ),

  -- ======================
  -- ICFES (por código DANE)
  -- ======================
  icfes_base AS (
    SELECT
      cole_cod_dane_sede,
      punt_global_median
    FROM icfes
  ),

  -- ======================
  -- Agregación ICFES por DANE
  -- ======================
  icfes_aggregated AS (
    SELECT
      cole_cod_dane_sede AS DANE_COLEGIO,
      AVG(punt_global_median) AS puntaje_median_colegio
    FROM icfes_base
    GROUP BY cole_cod_dane_sede
  ),

  colegio_grupo AS (
    SELECT
      *,
      CASE
        WHEN puntaje_median_colegio < ${divIcfes} THEN 'Col menor'
        ELSE 'Col mayor'
      END AS grupo_puntaje
    FROM icfes_aggregated
  ),
  estadosAcademicosUltimo AS (
    SELECT
      CODIGO_ESTUDIANTE,
      LOGIN,
      CAST(PERIODO AS INTEGER) AS PERIODO_ESTADOS,
      SUSPENSIONES_ACUMULADAS,
      PRUEBAS_ACADEMICAS_ACUMULADAS,
      INCOMPLETOS_TOTALES_ACUMULADOS
    FROM (
      SELECT
        ea.*,
        ROW_NUMBER() OVER (
          PARTITION BY CODIGO_ESTUDIANTE
          ORDER BY CAST(PERIODO AS INTEGER) DESC
        ) AS rn
      FROM estados_academicos ea
    ) t
    WHERE rn = 1
  ),


  -- ======================
  -- QUERY FINAL
  -- ======================
  base_final AS (

    SELECT
      i.CODIGO_ESTUDIANTE,
      i.PRIMER_NOMBRE,
      i.SEGUNDO_NOMBRE,
      i.PUNTAJE_ICFES,
      i.PRIMER_NOMBRE_IDENTITARIO,
      i.NUMERO_DOCUMENTO,
      i.LOGIN,
      i.ESTRATO_SOCIAL,
      CASE
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'CI' THEN 'CIEN'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'ME' THEN 'MEDI'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'HU' THEN 'CISO'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'AT' THEN 'ARTE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'ES' THEN 'DECA'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'IN' THEN 'INGE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'DE' THEN 'DERE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'AD' THEN 'ADMI'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'AQ' THEN 'ARQT'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'ED' THEN 'EDUC'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'EG' THEN 'EGOB'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'EC' THEN 'ECON'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'CD' THEN 'CIDE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'VI' THEN 'VINV'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'VA' THEN 'VACE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'CP' THEN 'CPER'
        ELSE i.CODIGO_FACULTAD_PROGRAMA_1
      END AS CODIGO_FACULTAD_PROGRAMA_1,
      i.CODIGO_PROGRAMA_1 PROGRAMA_PRINCIPAL,
      NULLIF(TRIM(i.CODIGO_PROGRAMA_2), '') AS DOUBLE_PROGRAM,
      i.TIPO_ADMISION,
      i.NOMBRE_COLEGIO,

      i.NIVEL_PROGRAMA_1,

      h.PGA,
      h.PRIMER_PERIODO_HISTORIAL,
      h.ULTIMO_PERIODO_HISTORIAL,
      ROUND(h.TOTAL_SEMESTRES_MATRICULADOS) AS TOTAL_SEMESTRES,
      h.PORCENTAJE_CREDITOS_APROBADOS,

      CASE
          WHEN h.PORCENTAJE_CREDITOS_APROBADOS < 0.50 THEN '< 50%'

          WHEN h.PORCENTAJE_CREDITOS_APROBADOS >= 0.50
               AND h.PORCENTAJE_CREDITOS_APROBADOS <= 0.65 THEN '51% - 65%'

          WHEN h.PORCENTAJE_CREDITOS_APROBADOS > 0.65
               AND h.PORCENTAJE_CREDITOS_APROBADOS <= 0.80 THEN '66% - 80%'

          ELSE '> 80%'
      END AS grupo_porcentaje,

      CASE
        WHEN ROUND(h.TOTAL_SEMESTRES_MATRICULADOS) < ${cantSemestres}
          THEN 'Sem menor a ' || CAST(${cantSemestres} AS VARCHAR(10))
        ELSE 'Sem mayor a ' || CAST(${cantSemestres} AS VARCHAR(10))
      END AS grupo_semestre,

      CASE
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('EC','AD','EG')
          THEN 'ECON, ADMIN, GOB'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('AT','AQ')
          THEN 'ART, ARQ Y DIS'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('CI','IN')
          THEN 'CIENC, ING'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('HU')
          THEN 'CI SO'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('DE')
          THEN 'DERE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('ED')
          THEN 'EDU'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('ME')
          THEN 'MED'
        ELSE 'EDIR, EGIN'
      END AS GRUPO_FACULT,

      CASE
        WHEN UPPER(i.CIUDAD_COLEGIO) IN ('BOGOTA D.C.', 'BOGOTA', 'CHIA')
        THEN 'BOGOTA, CHIA'

        WHEN UPPER(i.CIUDAD_COLEGIO) IN ('MEDELLIN', 'CALI', 'BARRANQUILLA','CARTAGENA')
        THEN 'CIUDADES PRINCIPALES'

        WHEN UPPER(i.CIUDAD_COLEGIO) IN (
            'BUCARAMANGA','FLORIDABLANCA',
            'GIRON','PIEDECUESTA',
            'PEREIRA','DOSQUEBRADAS',
            'MANIZALES','ARMENIA',
            'ARMENIA (QUINDIO)'
            'IBAGUE','NEIVA',
            'CUCUTA','VILLAVICENCIO',
            'SANTA MARTA','MONTERIA',
            'VALLEDUPAR','PASTO',
            'POPAYAN','TUNJA',
            'SINCELEJO','RIOHACHA',
            'YOPAL','QUIBDO'
        )
            THEN 'CIUDADES INTERMEDIAS'

        ELSE 'PEQUEÑAS MEDIANAS'

      END AS CITY,

      d.PERIODO_DESERCION,
      d.ESTATUS_ESTUDIANTE,
      cg.grupo_puntaje,
      cg.puntaje_median_colegio,

      ea.SUSPENSIONES_ACUMULADAS,
      ea.PRUEBAS_ACADEMICAS_ACUMULADAS,
      ea.INCOMPLETOS_TOTALES_ACUMULADOS


    FROM info AS i

    LEFT JOIN recentDesercion AS d
      ON d.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    LEFT JOIN historialUltimo AS h
      ON h.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE
     AND h.rn = 1

    LEFT JOIN colegio_grupo AS cg
      ON i.DANE_COLEGIO = cg.DANE_COLEGIO

    LEFT JOIN estadosAcademicosUltimo AS ea
      ON ea.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE


    WHERE
      i.CODIGO_ESTUDIANTE > 201520000
      AND i.NIVEL_PROGRAMA_1 = 'Pregrado'
      AND i.CODIGO_PROGRAMA_1 != 'OPYE'
      AND i.TIPO_ADMISION != 'Intercambio'
      AND d.ESTATUS_ESTUDIANTE IS NOT NULL
)
SELECT
    bf.*,

    CASE NTILE(4) OVER (ORDER BY bf.puntaje_median_colegio)
        WHEN 1 THEN 'Q1 0-318.8'
        WHEN 2 THEN 'Q2 318.8 - 340.95'
        WHEN 3 THEN 'Q3 340.95 - 353.9'
        WHEN 4 THEN 'Q4 359.9 - 500'
    END AS quartile_icfes_colegio,

    CASE NTILE(4) OVER (ORDER BY bf.PGA)
        WHEN 1 THEN 'Q1 '
        WHEN 2 THEN 'Q2 '
        WHEN 3 THEN 'Q3 '
        WHEN 4 THEN 'Q4 '
    END AS quartile_pga,

    CASE NTILE(4) OVER (ORDER BY bf.PORCENTAJE_CREDITOS_APROBADOS)
        WHEN 1 THEN 'Q1 '
        WHEN 2 THEN 'Q2 '
        WHEN 3 THEN 'Q3 '
        WHEN 4 THEN 'Q4 '
    END AS quartile_porcentaje_aprobado

FROM base_final bf;
`
)}

function _quartiled_periods(divIcfes,cantSemestres,__query,db,invalidation){return(
__query.sql(db,invalidation,"db")`WITH recentDesercion AS (
    SELECT
      CODIGO_ESTUDIANTE,
      ESTATUS_ESTUDIANTE,
      CAST(PERIODO AS INTEGER) AS PERIODO_DESERCION
    FROM (
      SELECT
        CODIGO_ESTUDIANTE,
        ESTATUS_ESTUDIANTE,
        PERIODO,
        ROW_NUMBER() OVER (
          PARTITION BY CODIGO_ESTUDIANTE
          ORDER BY CAST(PERIODO AS INTEGER) DESC
        ) AS rn
      FROM desercion
    ) t
    WHERE rn = 1
  ),

  historialUltimo AS (
    SELECT
      CODIGO_ESTUDIANTE,
      PGA,
      CAST(PERIODO AS INTEGER) AS ULTIMO_PERIODO_HISTORIAL,
      MIN(CAST(PERIODO AS INTEGER)) OVER (
        PARTITION BY CODIGO_ESTUDIANTE
      ) AS PRIMER_PERIODO_HISTORIAL,
      TOTAL_SEMESTRES_MATRICULADOS,
      PORCENTAJE_CREDITOS_APROBADOS,
      ROW_NUMBER() OVER (
        PARTITION BY CODIGO_ESTUDIANTE
        ORDER BY CAST(PERIODO AS INTEGER) DESC
      ) AS rn
    FROM historial
  ),

  -- =========================
  -- INFORMACION (sin normalización)
  -- =========================
  info AS (
    SELECT
      *
    FROM informacion
  ),

  -- ======================
  -- ICFES (por código DANE)
  -- ======================
  icfes_base AS (
    SELECT
      cole_cod_dane_sede,
      punt_global_median
    FROM icfes
  ),

  -- ======================
  -- Agregación ICFES por DANE
  -- ======================
  icfes_aggregated AS (
    SELECT
      cole_cod_dane_sede AS DANE_COLEGIO,
      AVG(punt_global_median) AS puntaje_median_colegio
    FROM icfes_base
    GROUP BY cole_cod_dane_sede
  ),

  colegio_grupo AS (
    SELECT
      *,
      CASE
        WHEN puntaje_median_colegio < ${divIcfes} THEN 'Col menor'
        ELSE 'Col mayor'
      END AS grupo_puntaje
    FROM icfes_aggregated
  ),
  estadosAcademicosUltimo AS (
    SELECT
      CODIGO_ESTUDIANTE,
      LOGIN,
      CAST(PERIODO AS INTEGER) AS PERIODO_ESTADOS,
      SUSPENSIONES_ACUMULADAS,
      PRUEBAS_ACADEMICAS_ACUMULADAS,
      INCOMPLETOS_TOTALES_ACUMULADOS
    FROM (
      SELECT
        ea.*,
        ROW_NUMBER() OVER (
          PARTITION BY CODIGO_ESTUDIANTE
          ORDER BY CAST(PERIODO AS INTEGER) DESC
        ) AS rn
      FROM estados_academicos ea
    ) t
    WHERE rn = 1
  ),


  -- ======================
  -- QUERY FINAL
  -- ======================
  base_final AS (

    SELECT
      i.CODIGO_ESTUDIANTE,
      -- i.PRIMER_NOMBRE,
      i.SEGUNDO_NOMBRE,
      i.PUNTAJE_ICFES,
      ROUND(CAST(i.PUNTAJE_ICFES AS DOUBLE), -1) AS saber11_group,
      i.LOGIN,
      i.ESTRATO_SOCIAL,
      CASE
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'CI' THEN 'CIEN'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'ME' THEN 'MEDI'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'HU' THEN 'CISO'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'AT' THEN 'ARTE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'ES' THEN 'DECA'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'IN' THEN 'INGE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'DE' THEN 'DERE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'AD' THEN 'ADMI'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'AQ' THEN 'ARQT'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'ED' THEN 'EDUC'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'EG' THEN 'EGOB'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'EC' THEN 'ECON'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'CD' THEN 'CIDE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'VI' THEN 'VINV'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'VA' THEN 'VACE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 = 'CP' THEN 'CPER'
        ELSE i.CODIGO_FACULTAD_PROGRAMA_1
      END AS CODIGO_FACULTAD_PROGRAMA_1,
      i.CODIGO_PROGRAMA_1 PROGRAMA_PRINCIPAL,
      i.TIPO_ADMISION,
      i.NOMBRE_COLEGIO,
      i.GENERO,
      i.NIVEL_PROGRAMA_1,

      h.PGA,
      h.PRIMER_PERIODO_HISTORIAL,
      h.ULTIMO_PERIODO_HISTORIAL,
      ROUND(h.TOTAL_SEMESTRES_MATRICULADOS) AS TOTAL_SEMESTRES_MATRICULADOS,
      h.PORCENTAJE_CREDITOS_APROBADOS,

      CASE
        WHEN ROUND(h.TOTAL_SEMESTRES_MATRICULADOS) < ${cantSemestres}
          THEN 'Sem menor a ' || CAST(${cantSemestres} AS VARCHAR(10))
        ELSE 'Sem mayor a ' || CAST(${cantSemestres} AS VARCHAR(10))
      END AS grupo_semestre,

      CASE
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('EC','AD','EG')
          THEN 'ECON, ADMIN, GOB'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('AT','AQ')
          THEN 'ART, ARQ Y DIS'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('CI','IN')
          THEN 'CIENC, ING'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('HU')
          THEN 'CI SO'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('DE')
          THEN 'DERE'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('ED')
          THEN 'EDU'
        WHEN i.CODIGO_FACULTAD_PROGRAMA_1 IN ('ME')
          THEN 'MED'
        ELSE 'EDIR, EGIN'
      END AS GRUPO_FACULT,

      CASE
        WHEN h.PRIMER_PERIODO_HISTORIAL <= 201820 THEN '2015-2018'
        WHEN h.PRIMER_PERIODO_HISTORIAL BETWEEN 201910 AND 202020 THEN '2019-2020'
        WHEN h.PRIMER_PERIODO_HISTORIAL >= 202110 THEN '2021-2023'
      END AS periodo_grupo,

      d.PERIODO_DESERCION,
      d.ESTATUS_ESTUDIANTE,
      cg.grupo_puntaje,
      cg.puntaje_median_colegio,

      ea.SUSPENSIONES_ACUMULADAS,
      ea.PRUEBAS_ACADEMICAS_ACUMULADAS,
      ea.INCOMPLETOS_TOTALES_ACUMULADOS


    FROM info AS i

    LEFT JOIN recentDesercion AS d
      ON d.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    LEFT JOIN historialUltimo AS h
      ON h.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE
     AND h.rn = 1

    LEFT JOIN colegio_grupo AS cg
      ON i.DANE_COLEGIO = cg.DANE_COLEGIO

    LEFT JOIN estadosAcademicosUltimo AS ea
      ON ea.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE


    WHERE
      i.CODIGO_ESTUDIANTE > 201520000
      AND i.NIVEL_PROGRAMA_1 = 'Pregrado'
      AND i.CODIGO_PROGRAMA_1 != 'OPYE'
      AND i.TIPO_ADMISION != 'Intercambio'
      AND d.ESTATUS_ESTUDIANTE IS NOT NULL
),
quartiles_periodo AS (
SELECT
    periodo_grupo,

    quantile_cont(CAST(SABER11_SCORE AS DOUBLE), 0.25) AS q1,
    quantile_cont(CAST(SABER11_SCORE AS DOUBLE), 0.50) AS q2,
    quantile_cont(CAST(SABER11_SCORE AS DOUBLE), 0.75) AS q3

FROM base_final
GROUP BY periodo_grupo
),
quartiles_pivot AS (
  SELECT

  MAX(CASE WHEN periodo_grupo='2015-2018' THEN q1 END) AS q1_1518,
  MAX(CASE WHEN periodo_grupo='2015-2018' THEN q2 END) AS q2_1518,
  MAX(CASE WHEN periodo_grupo='2015-2018' THEN q3 END) AS q3_1518,

  MAX(CASE WHEN periodo_grupo='2019-2020' THEN q1 END) AS q1_1920,
  MAX(CASE WHEN periodo_grupo='2019-2020' THEN q2 END) AS q2_1920,
  MAX(CASE WHEN periodo_grupo='2019-2020' THEN q3 END) AS q3_1920,

  MAX(CASE WHEN periodo_grupo='2021-2023' THEN q1 END) AS q1_2123,
  MAX(CASE WHEN periodo_grupo='2021-2023' THEN q2 END) AS q2_2123,
  MAX(CASE WHEN periodo_grupo='2021-2023' THEN q3 END) AS q3_2123

  FROM quartiles_periodo
)

SELECT
    bf.*,

    CASE
      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q1_1518
          THEN 'Q1 0-' || CAST(ROUND(qp.q1_1518,1) AS VARCHAR)

      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q2_1518
          THEN 'Q2 ' || CAST(ROUND(qp.q1_1518,1) AS VARCHAR) || '-' || CAST(ROUND(qp.q2_1518,1) AS VARCHAR)

      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q3_1518
          THEN 'Q3 ' || CAST(ROUND(qp.q2_1518,1) AS VARCHAR) || '-' || CAST(ROUND(qp.q3_1518,1) AS VARCHAR)

      ELSE
          'Q4 ' || CAST(ROUND(qp.q3_1518,1) AS VARCHAR) || '-500'
    END AS quartile_icfes_2015_2018,

    CASE
      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q1_1518
          THEN 'Q1 0-' || CAST(ROUND(qp.q1_1518,1) AS VARCHAR)

      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q2_1920
          THEN 'Q2 ' || CAST(ROUND(qp.q1_1518,1) AS VARCHAR) || '-' || CAST(ROUND(qp.q2_1920,1) AS VARCHAR)

      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q3_1920
          THEN 'Q3 ' || CAST(ROUND(qp.q2_1920,1) AS VARCHAR) || '-' || CAST(ROUND(qp.q3_1920,1) AS VARCHAR)

      ELSE
          'Q4 ' || CAST(ROUND(qp.q3_1518,1) AS VARCHAR) || '-500'
    END AS quartile_icfes_2019_2020,

    -- Quartiles if evaluated with 2021-2023 distribution
    CASE
      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q1_2123
          THEN 'Q1 0-' || CAST(ROUND(qp.q1_2123,1) AS VARCHAR)

      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q2_2123
          THEN 'Q2 ' || CAST(ROUND(qp.q1_2123,1) AS VARCHAR) || '-' || CAST(ROUND(qp.q2_2123,1) AS VARCHAR)

      WHEN CAST(bf.SABER11_SCORE AS DOUBLE) <= qp.q3_1518
          THEN 'Q3 ' || CAST(ROUND(qp.q2_2123,1) AS VARCHAR) || '-' || CAST(ROUND(qp.q3_1518,1) AS VARCHAR)

      ELSE
          'Q4 ' || CAST(ROUND(qp.q3_1518,1) AS VARCHAR) || '-500'
    END AS quartile_icfes_2021_2023

FROM base_final bf
  CROSS JOIN quartiles_pivot qp;
`
)}

export default function define(runtime, observer) {
  const main = runtime.module();
  function toString() { return this.url; }
  const fileAttachments = new Map([
    ["historial_desercion_estudiante.parquet", {url: new URL("./files/6243138be8dccac1bfa02614152ddc6cef4e975f5565e44fa4b061f7691b05c3da664841a7514827e8f4f2e4dacad0d77ea9e847a6df6379a4fc594ecd51bc9f.bin", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["historial_rendimiento_academico_estudiante.parquet", {url: new URL("./files/4373790069ac523f87a2730787df88c278ccaa5ad6b41505115915ddc90f877c8ef410db64ece5588fe33f6bef648c6cb3ba23730fa4b4dbc155eaa5e23e31d2.bin", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["informacion_actual_estudiante@3.parquet", {url: new URL("./files/b47aa1ee54088080944df2a7ce933765bfaa0c1544264f69f54c1973573ef7745d69e621962b755831519ce8f727cb5147ffccbb9a291ecf5a62dd49bff3f92d.bin", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["icfes_avg@1.csv", {url: new URL("./files/1fc2b57a0da7ad2d97373d116ed773622263ef7c17cd885cc6e5fc4c9c085c3253c1cb14b027efe29003a9f1ba86f17892dd2e732b76de42d7ece130a7282a0a.csv", import.meta.url), mimeType: "text/csv", toString}],
    ["historial_estados_academicos_estudiante@2.parquet", {url: new URL("./files/6bbeefb70a890f2e682316ad91276d9d9b8939b89b570ed102c87a8d7aaaaabf1e975312bf98e7525195d52d32db1faa95116f7b2a36a94f834579901387bcae.bin", import.meta.url), mimeType: "application/octet-stream", toString}]
  ]);
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));
  main.variable(observer("db")).define("db", ["DuckDBClient","FileAttachment"], _db);
  main.variable(observer("parallelsetData")).define("parallelsetData", ["divIcfes","cantSemestres","__query","db","invalidation"], _parallelsetData);
  main.variable(observer("quartiled_periods")).define("quartiled_periods", ["divIcfes","cantSemestres","__query","db","invalidation"], _quartiled_periods);
  const child1 = runtime.module(define1);
  main.import("viewof divIcfes", child1);
  main.import("divIcfes", child1);
  const child4 = runtime.module(define2);
  main.import("viewof cantSemestres", child4);
  main.import("cantSemestres", child4);
  return main;
}
