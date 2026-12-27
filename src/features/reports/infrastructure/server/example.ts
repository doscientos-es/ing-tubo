import { randomUUID } from 'node:crypto'

import { createReport, type ReportSection } from '../../domain/report'
import { initialTemplate } from '../../domain/template'

export function exampleReport() {
  const report = createReport(
    {
      title: 'Rehabilitación de fachada · Edificio Arrieta',
      reference: 'IT-2027-001',
      client: 'Construcciones Norte · Ejemplo',
      location: 'Bilbao, Bizkaia · Emplazamiento ficticio',
      description:
        'Intervención de rehabilitación de una fachada. Se aporta para el ejemplo una configuración de andamio multidireccional de 18 m de altura y 24 m de longitud. El expediente ilustra la preparación y revisión de una memoria documental.',
      scaffold: 'Andamio multidireccional',
      height: '18 m',
      length: '24 m',
      observations: 'Expediente de demostración. Todos los datos son ficticios.',
      technician: 'Técnico de ejemplo',
    },
    initialTemplate,
    randomUUID(),
    new Date().toISOString(),
  )
  const texts = [
    'La presente memoria organiza la información aportada para la rehabilitación de la fachada del edificio Arrieta. Su finalidad es reunir la descripción de la intervención y la documentación gráfica y técnica del expediente en un documento revisable.\n\nEl alcance de este ejemplo se limita a la preparación documental. Los datos representados son ficticios y no describen una estructura ejecutada.',
    'La intervención se sitúa, a efectos de esta demostración, en Bilbao, Bizkaia. La ubicación detallada, las condiciones de apoyo, los accesos y la interacción con el entorno deben concretarse en el expediente real.\n\nLas fotografías de contexto se incorporarán en este apartado para facilitar la lectura conjunta de las condiciones descritas y su documentación gráfica.',
    'Se describe un sistema de andamio multidireccional destinado a la intervención indicada. La siguiente ficha recoge únicamente los datos declarados para el ejemplo. No constituye una comprobación resistente de la estructura.',
    'Este apartado reúne los planos, detalles y resultados técnicos facilitados por el responsable del proyecto. Los originales se conservan asociados al expediente.\n\nNo se han aportado planos ni resultados de cálculo a este ejemplo. Su incorporación permitirá documentar las fuentes utilizadas y situar cada recurso gráfico junto a su explicación.',
    'El procedimiento específico debe proceder de las instrucciones aportadas y validadas por el técnico responsable. La aplicación organizará ese contenido y colocará las ilustraciones de cada fase en su apartado.\n\nEn este ejemplo no se desarrollan instrucciones de montaje, uso ni desmontaje. No se han aportado datos suficientes para redactarlas.',
    'Las referencias técnicas y normativas se incluirán con la denominación y la versión facilitadas por el responsable del proyecto. Este ejemplo no incorpora un catálogo normativo validado ni declara el cumplimiento de una norma.',
    'El expediente mantiene sus datos, documentos de origen y contenido editable en un único espacio de trabajo. La publicación crea una versión independiente de los cambios posteriores del borrador.\n\nAntes de publicar un informe real, el técnico responsable debe revisar su contenido, resolver los pendientes y verificar la documentación incorporada.',
  ]
  report.sections = report.template.sections.map((s, i): ReportSection => ({
    id: s.id,
    title: s.title,
    blocks: [{ type: 'paragraph', text: texts[i] ?? '' }],
    reviewed: false,
    sourceIds: [],
    warnings: [],
    origin: 'example',
  }))
  report.sections.at(2)?.blocks.push({
    type: 'table',
    columns: ['Parámetro', 'Dato aportado'],
    rows: [
      ['Sistema', report.details.scaffold],
      ['Altura', report.details.height],
      ['Longitud', report.details.length],
      ['Estado', 'Ejemplo sin validación técnica'],
    ],
  })
  return report
}
