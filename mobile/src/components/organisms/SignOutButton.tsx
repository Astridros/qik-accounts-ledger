import { useSession } from '../../hooks/useSession';
import { ACTIONS } from '../../utils/labels';
import { Button } from '../atoms/Button';

export function SignOutButton() {
  const { signOut } = useSession();
  return (
    <Button
      title={ACTIONS.signOut}
      variant="link"
      onPress={() => void signOut()}
    />
  );
}
