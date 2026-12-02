import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'chupar',
  aliases: ['suck', 'oral'],
  category: 'nsfw',
  emoji: '🫦',
  cost: 100,
  kind: 'nsfw',
});
