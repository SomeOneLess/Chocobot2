import { createInteractionCommand } from '../../services/roleplay/command.js';
import { BESAR_PHRASES } from '../../services/roleplay/phrases.js';

export default createInteractionCommand({
  name: 'besar',
  aliases: ['kiss'],
  category: 'roleplay',
  emoji: '💋',
  cost: 10,
  kind: 'sfw',
  phrases: BESAR_PHRASES,
});
