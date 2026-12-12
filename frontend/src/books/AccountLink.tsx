import { Link } from "react-router";

import { ledgerPath } from "./links";
import { accountName } from "./queries";

export function AccountLink({ account }: { account: string }) {
  return (
    <Link to={ledgerPath(account)} className="link">
      {accountName(account)}
    </Link>
  );
}
