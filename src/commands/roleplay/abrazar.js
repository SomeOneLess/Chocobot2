import { createInteractionCommand } from '../../services/roleplay/command.js';
import { ABRAZAR_PHRASES } from '../../services/roleplay/phrases.js';

export default createInteractionCommand({
  name: 'abrazar',
  aliases: ['hug'],
  category: 'roleplay',
  emoji: '🤗',
  cost: 10,
  kind: 'sfw',
  phrases: ABRAZAR_PHRASES,
});
