import { useAuth } from '../../context/AuthContext';
import { Field } from '../Field';

export default function ProfileForm() {
  const { user } = useAuth();

  return (
    <section className="card form">
      <h2>Profile</h2>
      {user?.enrollment && (
        <Field label="CURAJ enrollment number" hint="Linked university identity">
          <input value={user.enrollment} disabled readOnly />
        </Field>
      )}
      <Field label="Name">
        <input value={user!.name} disabled readOnly />
      </Field>
      <Field label="Department">
        <input value={user!.department || 'Not set'} disabled readOnly />
      </Field>
      <Field label="Email" hint="Locked to your verified account for security">
        <input type="email" value={user!.email} disabled readOnly />
      </Field>
      <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
        Your profile details are locked to your verified university account. Contact the admin if anything needs to be corrected.
      </p>
    </section>
  );
}
