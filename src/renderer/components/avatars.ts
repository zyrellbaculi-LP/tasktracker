/**
 * The five animal avatars (Phase 11, section 4.1). Original artwork kept as SVG
 * files in resources/avatars and bundled by Vite; each is a full circle with its own
 * pastel background, never recoloured per theme.
 */
import bunny from '../../../resources/avatars/bunny.svg?url'
import cat from '../../../resources/avatars/cat.svg?url'
import fox from '../../../resources/avatars/fox.svg?url'
import panda from '../../../resources/avatars/panda.svg?url'
import shiba from '../../../resources/avatars/shiba.svg?url'
import type { AnimalId } from '@shared/profile'

export const ANIMAL_SRC: Readonly<Record<AnimalId, string>> = { cat, shiba, panda, fox, bunny }
