import { Button, Text, useNotionContext } from 'react-notion-x'

// Pulsanti verso Spotify, YouTube, Instagram e GitHub: il logo del servizio
// compare da solo accanto al testo (le icone della barra in alto,
// public/icons). Il testo è quello scritto in Notion; senza nome, per
// esempio «Ascolta su Spotify».

// servizi con un logo (public/icons) e il testo se il pulsante non ha nome
const services: [RegExp, string, string][] = [
  [/(^|\.)spotify\.com$/, 'spotify', 'Ascolta su Spotify'],
  [
    /(^|\.)(youtube|youtube-nocookie)\.com$|^youtu\.be$/,
    'youtube',
    'Guarda su YouTube'
  ],
  [/(^|\.)instagram\.com$/, 'instagram', 'Apri su Instagram'],
  [/(^|\.)github\.com$/, 'github', 'Apri su GitHub']
]

function serviceOf(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    return services.find(([re]) => re.test(host))
  } catch {
    return undefined
  }
}

const ServiceIcon = ({ icon }: { icon: string }) => (
  <span
    className='g-service-icon'
    aria-hidden='true'
    style={{
      WebkitMaskImage: `url(/icons/${icon}.svg)`,
      maskImage: `url(/icons/${icon}.svg)`
    }}
  />
)

const value = (record: any) => record?.value?.value ?? record?.value

// /pulsante di Notion con azione «Apri URL» verso un servizio con logo:
// diventa un link vero (si apre in una nuova scheda) con il logo. Tutti gli
// altri pulsanti restano quelli di react-notion-x.
export function ServiceButton(props: any) {
  const { recordMap } = useNotionContext()
  const { block, blockId } = props
  const automation = value(
    (recordMap as any).automation?.[block.format?.automation_id]
  )
  const action = value(
    (recordMap as any).automation_action?.[automation?.action_ids?.[0]]
  )
  const target = action?.type === 'open_page' ? action.config?.target : null
  const url: string | undefined =
    target?.type === 'url' ? target.url : undefined
  const service = url ? serviceOf(url) : undefined
  if (!url || !service) return <Button {...props} />
  const [, icon, label] = service

  const color = block.format?.block_color || 'default'
  const title = block.properties?.title
  return (
    <div className={`notion-button-block g-service-button ${blockId}`}>
      <a
        className={`notion-button notion-${color} ${blockId}`}
        href={url}
        target='_blank'
        rel='noopener noreferrer'
      >
        <ServiceIcon icon={icon} />
        {automation?.properties?.name ||
          (title ? <Text value={title} block={block} /> : label)}
      </a>
    </div>
  )
}
