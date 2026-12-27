import type { Template } from './report'

export const initialTemplate: Template = {
  id: '60cfded4-3848-4865-95fc-df46f7f554ee',
  version: 1,
  name: 'Memoria técnica de andamio',
  description:
    'Una estructura inicial para describir la intervención, incorporar la documentación técnica y preparar su revisión.',
  sections: [
    {
      id: 'objeto',
      title: 'Objeto y alcance',
      layout: 'text',
      required: true,
      instructions:
        'Explica el propósito de la intervención y delimita lo que documenta el expediente. Usa solo los datos aportados. No atribuyas al informe una aprobación o certificación.',
    },
    {
      id: 'emplazamiento',
      title: 'Emplazamiento y entorno',
      layout: 'illustrated',
      required: true,
      instructions:
        'Describe el emplazamiento y las condiciones del entorno que consten en las fuentes. Integra las fotografías de contexto asignadas. No supongas condiciones del terreno, accesos ni distancias.',
    },
    {
      id: 'configuracion',
      title: 'Descripción de la estructura',
      layout: 'table',
      required: true,
      instructions:
        'Describe el sistema de andamio, el uso y las dimensiones facilitadas. Incluye una tabla de datos conocidos. No deduzcas cargas admisibles, amarres ni prestaciones a partir de imágenes.',
    },
    {
      id: 'documentacion',
      title: 'Documentación gráfica y técnica',
      layout: 'illustrated',
      required: true,
      instructions:
        'Relaciona planos, documentación y resultados de cálculo aportados. Resume únicamente información documentada y cita sus identificadores. No realices cálculos ni declares conformidad.',
    },
    {
      id: 'procedimiento',
      title: 'Procedimiento específico',
      layout: 'illustrated',
      required: true,
      instructions:
        'Organiza y redacta las instrucciones específicas de montaje, uso y desmontaje aportadas y validadas por el técnico. Si faltan, solicita esas instrucciones como pendiente. No inventes secuencias ni medidas de seguridad.',
    },
    {
      id: 'referencias',
      title: 'Referencias y documentación aplicable',
      layout: 'text',
      required: true,
      instructions:
        'Relaciona solo referencias normativas o técnicas expresamente aportadas con su denominación y versión cuando consten. No inventes números de norma, vigencia ni conclusiones de cumplimiento.',
    },
    {
      id: 'observaciones',
      title: 'Observaciones y cierre',
      layout: 'text',
      required: true,
      instructions:
        'Recoge observaciones de la obra, límites y puntos expresamente aportados. Identifica la revisión pendiente sin emitir certificaciones ni sustituir la firma profesional.',
    },
  ],
}
