import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'fuck',
  aliases: ['coger', 'follar'],
  category: 'nsfw',
  emoji: '🔞',
  cost: 100,
  kind: 'nsfw',
});
