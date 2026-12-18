/** The animal avatars' SVG text, for the PDF report (which can load nothing). */
import bunny from '../../../resources/avatars/bunny.svg?raw'
import cat from '../../../resources/avatars/cat.svg?raw'
import fox from '../../../resources/avatars/fox.svg?raw'
import panda from '../../../resources/avatars/panda.svg?raw'
import shiba from '../../../resources/avatars/shiba.svg?raw'
import type { AnimalId } from '@shared/profile'

export const ANIMAL_SVG: Readonly<Record<AnimalId, string>> = { cat, shiba, panda, fox, bunny }
