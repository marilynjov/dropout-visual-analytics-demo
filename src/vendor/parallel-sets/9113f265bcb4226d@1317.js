import define1 from "./d652edf3d4a78e1b@594.js";
import define2 from "./fd998ce361f7bda3@996.js";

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
  transferencias: FileAttachment("Transferencias_Internas.parquet"),
  financiamiento: FileAttachment("informacion_financiera_estudiante.parquet"),
  matriculados: FileAttachment("Info_Matriculados.parquet")
})
)}

function _parallelsetData(divIcfes,cantSemestres,__query,db,invalidation){return(
__query.sql(db,invalidation,"db")`WITH recentDesercion AS (
    SELECT
      CODIGO_ESTUDIANTE,
      ESTATUS_ESTUDIANTE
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
      CAST(PERIODO AS INTEGER) AS ULTIMO_PERIODO,
      MIN(CAST(PERIODO AS INTEGER)) OVER (
        PARTITION BY CODIGO_ESTUDIANTE
      ) AS PRIMER_PERIODO,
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
      AVG(punt_global_median) AS MEDIANA_ICFES_COL
    FROM icfes_base
    GROUP BY cole_cod_dane_sede
  ),

  colegio_grupo AS (
    SELECT
      *,
      CASE
        WHEN MEDIANA_ICFES_COL < 340 THEN 'Col menor'
        ELSE 'Col mayor'
      END AS GRUPO_COLEGIO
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

  financiamientoUltimo AS (
    SELECT
      CODIGO_ESTUDIANTE,
      TIPO_SECCION,
      CAST(PERIODO AS INTEGER) AS PERIODO_FIN,
      ROW_NUMBER() OVER (
        PARTITION BY CODIGO_ESTUDIANTE
        ORDER BY CAST(PERIODO AS INTEGER) DESC
      ) AS rn
    FROM financiamiento
  ),

  transferenciasAgg AS (
    SELECT
      CODIGO_ESTUDIANTE,
      COUNT(*) AS CANT_TRANSFERENCIAS,
      MAX_BY(PROGRAMA_ANTERIOR, CAST(PERIODO AS INTEGER)) AS PROGRAMA_ANTERIOR

    FROM transferencias
    GROUP BY CODIGO_ESTUDIANTE
  ),

  programaOrigen AS (
    -- historial uses integer CODIGO_ESTUDIANTE; matriculados uses string — cast to align.
    -- Also, period codes differ between tables so we just take the earliest period
    -- per student directly from matriculados instead of matching on PRIMER_PERIODO.
    SELECT
      CAST(CODIGO_ESTUDIANTE AS BIGINT) AS CODIGO_ESTUDIANTE,
      CODIGO_PROGRAMA_1 AS PROGRAMA_ORIGEN
    FROM (
      SELECT
        CODIGO_ESTUDIANTE,
        CODIGO_PROGRAMA_1,
        ROW_NUMBER() OVER (
          PARTITION BY CODIGO_ESTUDIANTE
          ORDER BY CAST(PERIODO AS INTEGER)
        ) AS rn
      FROM matriculados
      WHERE NIVEL_PROGRAMA_1 = 'PREGRADO'
        AND CODIGO_PROGRAMA_1 IS NOT NULL AND TRIM(CODIGO_PROGRAMA_1) != ''
    ) t
    WHERE rn = 1
  ),

  -- ===========================
  -- ÚLTIMO PERIODO EN PREGRADO
  -- ===========================
  ultimoPregrad AS (
    SELECT
      CAST(CODIGO_ESTUDIANTE AS BIGINT) AS CODIGO_ESTUDIANTE,
      CODIGO_PROGRAMA_1,
      CODIGO_FACULTAD_PROGRAMA_1,
      CAST(PERIODO AS INTEGER) AS ULTIMO_PERIODO_PREGRADO
    FROM (
      SELECT
        CODIGO_ESTUDIANTE,
        CODIGO_PROGRAMA_1,
        CODIGO_FACULTAD_PROGRAMA_1,
        PERIODO,
        ROW_NUMBER() OVER (
          PARTITION BY CODIGO_ESTUDIANTE
          ORDER BY CAST(PERIODO AS INTEGER) DESC
        ) AS rn
      FROM matriculados
      WHERE NIVEL_PROGRAMA_1 = 'PREGRADO'
        AND CODIGO_PROGRAMA_1 IS NOT NULL AND TRIM(CODIGO_PROGRAMA_1) != ''
    ) t
    WHERE rn = 1
  ),

  -- Último financiamiento en el período pregrado del estudiante
  financiamientoPregrad AS (
    SELECT
      CODIGO_ESTUDIANTE,
      TIPO_SECCION
    FROM (
      SELECT
        f.CODIGO_ESTUDIANTE,
        f.TIPO_SECCION,
        ROW_NUMBER() OVER (
          PARTITION BY f.CODIGO_ESTUDIANTE
          ORDER BY CAST(f.PERIODO AS INTEGER) DESC
        ) AS rn
      FROM financiamiento f
      INNER JOIN ultimoPregrad up
        ON f.CODIGO_ESTUDIANTE = up.CODIGO_ESTUDIANTE
       AND CAST(f.PERIODO AS INTEGER) <= up.ULTIMO_PERIODO_PREGRADO
    ) t
    WHERE rn = 1
  ),

  -- Historial del último período en que el estudiante estuvo en pregrado
  historialPregrad AS (
    SELECT
      CODIGO_ESTUDIANTE,
      PGA,
      CAST(PERIODO AS INTEGER) AS ULTIMO_PERIODO,
      PRIMER_PERIODO,
      TOTAL_SEMESTRES_MATRICULADOS,
      PORCENTAJE_CREDITOS_APROBADOS
    FROM (
      SELECT
        h.*,
        MIN(CAST(h.PERIODO AS INTEGER)) OVER (PARTITION BY h.CODIGO_ESTUDIANTE) AS PRIMER_PERIODO,
        ROW_NUMBER() OVER (
          PARTITION BY h.CODIGO_ESTUDIANTE
          ORDER BY CAST(h.PERIODO AS INTEGER) DESC
        ) AS rn
      FROM historial h
      INNER JOIN ultimoPregrad up
        ON h.CODIGO_ESTUDIANTE = up.CODIGO_ESTUDIANTE
       AND CAST(h.PERIODO AS INTEGER) <= up.ULTIMO_PERIODO_PREGRADO
    ) h
    WHERE rn = 1
  ),

  -- Estatus deserción del último período en que el estudiante estuvo en pregrado.
  -- GRADUADO se prioriza y no tiene límite de período (la graduación suele registrarse
  -- en el período siguiente al último de matrícula). Para otros estados, solo se
  -- consideran registros hasta el último período en pregrado.
  desercionPregrad AS (
    SELECT
      t.CODIGO_ESTUDIANTE,
      t.ESTATUS_ESTUDIANTE
    FROM (
      SELECT
        CAST(d.CODIGO_ESTUDIANTE AS BIGINT) AS CODIGO_ESTUDIANTE,
        d.ESTATUS_ESTUDIANTE,
        d.PERIODO,
        ROW_NUMBER() OVER (
          PARTITION BY CAST(d.CODIGO_ESTUDIANTE AS BIGINT)
          ORDER BY
            CASE WHEN d.ESTATUS_ESTUDIANTE = 'GRADUADO' THEN 0 ELSE 1 END,
            CAST(d.PERIODO AS INTEGER) DESC
        ) AS rn
      FROM desercion d
      INNER JOIN ultimoPregrad up
        ON CAST(d.CODIGO_ESTUDIANTE AS BIGINT) = up.CODIGO_ESTUDIANTE
       AND (
         d.ESTATUS_ESTUDIANTE = 'GRADUADO'
         OR CAST(d.PERIODO AS INTEGER) <= up.ULTIMO_PERIODO_PREGRADO
       )
    ) t
    WHERE rn = 1
  ),

  -- Vista unificada: usa datos de pregrado cuando el estudiante ya no está en pregrado
  efectivo AS (
    SELECT
      i.*,
      COALESCE(
        CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN i.CODIGO_FACULTAD_PROGRAMA_1 END,
        up.CODIGO_FACULTAD_PROGRAMA_1
      ) AS FACULTAD_EFECTIVA,
      COALESCE(
        CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN i.CODIGO_PROGRAMA_1 END,
        up.CODIGO_PROGRAMA_1
      ) AS PROGRAMA_EFECTIVO,
      (up.CODIGO_ESTUDIANTE IS NOT NULL) AS TIENE_PREGRADO
    FROM info i
    LEFT JOIN ultimoPregrad up ON up.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE
  ),

  -- Historial efectivo: para estudiantes ya no en pregrado, usa datos del último período en pregrado
  historialEfectivo AS (
    SELECT
      i.CODIGO_ESTUDIANTE,
      CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN h.PGA                        ELSE hp.PGA                        END AS PGA,
      CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN h.PRIMER_PERIODO              ELSE hp.PRIMER_PERIODO              END AS PRIMER_PERIODO,
      CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN h.ULTIMO_PERIODO              ELSE hp.ULTIMO_PERIODO              END AS ULTIMO_PERIODO,
      CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN h.TOTAL_SEMESTRES_MATRICULADOS ELSE hp.TOTAL_SEMESTRES_MATRICULADOS END AS TOTAL_SEMESTRES_MATRICULADOS,
      CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN h.PORCENTAJE_CREDITOS_APROBADOS ELSE hp.PORCENTAJE_CREDITOS_APROBADOS END AS PORCENTAJE_CREDITOS_APROBADOS
    FROM efectivo i
    LEFT JOIN historialUltimo h  ON h.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE AND h.rn = 1
    LEFT JOIN historialPregrad hp ON hp.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE
  ),

  -- ======================
  -- QUERY FINAL
  -- ======================
  base_final AS (

    SELECT
      i.CODIGO_ESTUDIANTE,
      -- i.PRIMER_NOMBRE,
      i.ESTRATO_SOCIAL,
      CASE
        WHEN i.FACULTAD_EFECTIVA = 'CI' THEN 'CIEN'
        WHEN i.FACULTAD_EFECTIVA = 'ME' THEN 'MEDI'
        WHEN i.FACULTAD_EFECTIVA = 'HU' THEN 'CISO'
        WHEN i.FACULTAD_EFECTIVA = 'AT' THEN 'ARTE'
        WHEN i.FACULTAD_EFECTIVA = 'ES' THEN 'DECA'
        WHEN i.FACULTAD_EFECTIVA = 'IN' THEN 'INGE'
        WHEN i.FACULTAD_EFECTIVA = 'DE' THEN 'DERE'
        WHEN i.FACULTAD_EFECTIVA = 'AD' THEN 'ADMI'
        WHEN i.FACULTAD_EFECTIVA = 'AQ' THEN 'ARQT'
        WHEN i.FACULTAD_EFECTIVA = 'ED' THEN 'EDUC'
        WHEN i.FACULTAD_EFECTIVA = 'EG' THEN 'EGOB'
        WHEN i.FACULTAD_EFECTIVA = 'EC' THEN 'ECON'
        WHEN i.FACULTAD_EFECTIVA = 'CD' THEN 'CIDE'
        WHEN i.FACULTAD_EFECTIVA = 'VI' THEN 'VINV'
        WHEN i.FACULTAD_EFECTIVA = 'VA' THEN 'VACE'
        WHEN i.FACULTAD_EFECTIVA = 'CP' THEN 'CPER'
        ELSE i.FACULTAD_EFECTIVA
      END AS CODIGO_FACULTAD,
      i.PROGRAMA_EFECTIVO AS PROGRAMA_PRINCIPAL,
      NULLIF(TRIM(i.CODIGO_PROGRAMA_2), '') AS PROGRAMA_DOBLE,
      i.TIPO_ADMISION,
      i.NOMBRE_COLEGIO,
      i.FINANCIAMIENTO_HISTORICO,
      CASE
          WHEN CAST(i.PUNTAJE_ICFES AS INTEGER) IN (499,100) THEN NULL
          ELSE CAST(i.PUNTAJE_ICFES AS INTEGER)
      END AS PUNTAJE_ICFES,
      i.LOGIN,

      h.PGA,
      h.PRIMER_PERIODO,
      h.ULTIMO_PERIODO,
      LPAD(CAST(CAST(ROUND(h.TOTAL_SEMESTRES_MATRICULADOS) AS INTEGER) AS VARCHAR), 2, '0') AS TOTAL_SEMESTRES,
      h.PORCENTAJE_CREDITOS_APROBADOS,

      CASE
          WHEN h.PORCENTAJE_CREDITOS_APROBADOS < 0.50 THEN '< 50%'
          WHEN h.PORCENTAJE_CREDITOS_APROBADOS < 0.70 THEN '50% - 69%'
          WHEN h.PORCENTAJE_CREDITOS_APROBADOS < 0.80 THEN '70% - 79%'
          ELSE '≥ 80%'
      END AS GRUPO_TASA_APROBACION,

      CASE
        WHEN ROUND(h.TOTAL_SEMESTRES_MATRICULADOS) < ${cantSemestres}
          THEN 'Sem menor a ' || CAST(${cantSemestres} AS VARCHAR(10))
        ELSE 'Sem mayor a ' || CAST(${cantSemestres} AS VARCHAR(10))
      END AS grupo_semestre,

      CASE
        WHEN i.FACULTAD_EFECTIVA IN ('EC','AD','EG')
          THEN 'ECON, ADMIN, GOB'
        WHEN i.FACULTAD_EFECTIVA IN ('AT','AQ')
          THEN 'ART, ARQ Y DIS'
        WHEN i.FACULTAD_EFECTIVA IN ('CI','IN')
          THEN 'CIENC, ING'
        WHEN i.FACULTAD_EFECTIVA IN ('HU')
          THEN 'CI SO'
        WHEN i.FACULTAD_EFECTIVA IN ('DE')
          THEN 'DERE'
        WHEN i.FACULTAD_EFECTIVA IN ('ED')
          THEN 'EDU'
        WHEN i.FACULTAD_EFECTIVA IN ('ME')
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

      END AS CAT_CIUDADES,

      COALESCE(
        CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN d.ESTATUS_ESTUDIANTE END,
        dp.ESTATUS_ESTUDIANTE
      ) AS ESTATUS_ESTUDIANTE,
      CASE
        WHEN COALESCE(t.CANT_TRANSFERENCIAS, 0) != 0
          THEN COALESCE(
            CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN d.ESTATUS_ESTUDIANTE END,
            dp.ESTATUS_ESTUDIANTE
          ) || '_TRANSFERIDO_' || CAST(COALESCE(t.CANT_TRANSFERENCIAS, 0) AS VARCHAR)
        ELSE COALESCE(
          CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN d.ESTATUS_ESTUDIANTE END,
          dp.ESTATUS_ESTUDIANTE
        )
      END AS ESTATUS_TRANSFERENCIAS,

      cg.GRUPO_COLEGIO,
      cg.MEDIANA_ICFES_COL,

      ea.SUSPENSIONES_ACUMULADAS,
      ea.PRUEBAS_ACADEMICAS_ACUMULADAS,
      ea.INCOMPLETOS_TOTALES_ACUMULADOS,

      COALESCE(
        CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN f.TIPO_SECCION END,
        fp.TIPO_SECCION
      ) AS ULTIMO_FINANCIAMIENTO,
      COALESCE(t.CANT_TRANSFERENCIAS, 0) AS CANT_TRANSFERENCIAS,
      t.PROGRAMA_ANTERIOR,

      po.PROGRAMA_ORIGEN

    FROM efectivo AS i

    LEFT JOIN recentDesercion AS d
      ON d.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    LEFT JOIN desercionPregrad AS dp
      ON dp.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    LEFT JOIN historialEfectivo AS h
      ON h.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    LEFT JOIN colegio_grupo AS cg
      ON i.DANE_COLEGIO = cg.DANE_COLEGIO

    LEFT JOIN estadosAcademicosUltimo AS ea
      ON ea.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    LEFT JOIN financiamientoUltimo f
      ON f.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE
     AND f.rn = 1

    LEFT JOIN financiamientoPregrad fp
      ON fp.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    LEFT JOIN transferenciasAgg t
      ON t.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    LEFT JOIN programaOrigen po
      ON po.CODIGO_ESTUDIANTE = i.CODIGO_ESTUDIANTE

    WHERE
      PRIMER_PERIODO > 201500
      AND (i.NIVEL_PROGRAMA_1 = 'Pregrado' OR i.TIENE_PREGRADO)
      AND i.PROGRAMA_EFECTIVO != 'OPYE'
      AND i.TIPO_ADMISION != 'Intercambio'
      AND COALESCE(
        CASE WHEN i.NIVEL_PROGRAMA_1 = 'Pregrado' THEN d.ESTATUS_ESTUDIANTE END,
        dp.ESTATUS_ESTUDIANTE
      ) IS NOT NULL
)
SELECT bf.*
FROM base_final bf;
`
)}

export default function define(runtime, observer) {
  const main = runtime.module();
  function toString() { return this.url; }
  const fileAttachments = new Map([
    ["historial_desercion_estudiante.parquet", {url: new URL("./files/historial_desercion_estudiante.parquet", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["historial_rendimiento_academico_estudiante.parquet", {url: new URL("./files/4373790069ac523f87a2730787df88c278ccaa5ad6b41505115915ddc90f877c8ef410db64ece5588fe33f6bef648c6cb3ba23730fa4b4dbc155eaa5e23e31d2.bin", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["informacion_actual_estudiante@3.parquet", {url: new URL("./files/b47aa1ee54088080944df2a7ce933765bfaa0c1544264f69f54c1973573ef7745d69e621962b755831519ce8f727cb5147ffccbb9a291ecf5a62dd49bff3f92d.bin", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["icfes_avg@1.csv", {url: new URL("./files/1fc2b57a0da7ad2d97373d116ed773622263ef7c17cd885cc6e5fc4c9c085c3253c1cb14b027efe29003a9f1ba86f17892dd2e732b76de42d7ece130a7282a0a.csv", import.meta.url), mimeType: "text/csv", toString}],
    ["historial_estados_academicos_estudiante@2.parquet", {url: new URL("./files/6bbeefb70a890f2e682316ad91276d9d9b8939b89b570ed102c87a8d7aaaaabf1e975312bf98e7525195d52d32db1faa95116f7b2a36a94f834579901387bcae.bin", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["Transferencias_Internas.parquet", {url: new URL("./files/c9793884fbb71dab6beeed53111a7b645bdd2403d4bf64fb1ec20cfaa400ebdb24c5739a9609ff4c6f6bda95a416ce2546c1480da6dbbbf8b47cb505e3efb434.bin", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["informacion_financiera_estudiante.parquet", {url: new URL("./files/a24ee1cf4f915a2385ec6e78830a05b640ed257cb095e1e80e746d05cef9ed9825493f85706027a6983e80f756015c8aa8e26c933dfa9fd3a3d12b0b833e69b7.bin", import.meta.url), mimeType: "application/octet-stream", toString}],
    ["Info_Matriculados.parquet", {url: new URL("./files/Info_Matriculados.parquet", import.meta.url), mimeType: "application/octet-stream", toString}]
  ]);
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));
  main.variable(observer("db")).define("db", ["DuckDBClient","FileAttachment"], _db);
  main.variable(observer("parallelsetData")).define("parallelsetData", ["divIcfes","cantSemestres","__query","db","invalidation"], _parallelsetData);
  const child1 = runtime.module(define1);
  main.import("viewof divIcfes", child1);
  main.import("divIcfes", child1);
  const child4 = runtime.module(define2);
  main.import("viewof cantSemestres", child4);
  main.import("cantSemestres", child4);
  return main;
}
