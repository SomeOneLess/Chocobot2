import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'empujar',
  aliases: ['push'],
  category: 'roleplay',
  emoji: '👐',
  cost: 10,
  kind: 'sfw',
});
