/** Opens only web addresses, so nothing else typed here can run. */
export function Website({ address }: { address: string }) {
  if (!/^https?:\/\//i.test(address)) return address;
  return (
    <a href={address} target="_blank" rel="noreferrer" className="wrap-anywhere text-cerulean-text hover:underline">
      {address.replace(/^https?:\/\//i, "")}
    </a>
  );
}
