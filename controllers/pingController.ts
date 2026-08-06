/**
 * Ping Controller
 * Returns instant "OK" response for health checks and monitoring
 */
const ping = (_req: any, res: any) => {
  res.status(200).send('OK');
};

export { ping };