export const orderPublicId = (uuid: string) => `#ORD-${uuid.replace(/-/g, '').slice(0, 6).toUpperCase()}`;

export const statusToUi = (status: string) => status.replace('_', '-');

export const timeAgo = (dateLike: string | Date) => {
  const date = typeof dateLike === 'string' ? new Date(dateLike) : dateLike;
  const diffMs = Date.now() - date.getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));

  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
};
