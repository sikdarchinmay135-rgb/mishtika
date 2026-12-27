
const claimFirstOwner = async () => {
  await checkOwnerSession();

  // Generate one secure code and reuse the SAME code
  // for both issuance and claim.
  const bootstrapCode = createBootstrapCode();

  const { data: issued, error: issueError } = await supabase.rpc(
    "issue_mishtika_first_owner_bootstrap",
    {
      p_bootstrap_code: bootstrapCode,
    }
  );

  if (issueError) {
    throw new Error(
      `Bootstrap authorization failed: ${issueError.message}`
    );
  }

  if (!issued?.success) {
    throw new Error(
      issued?.message || "First Owner authorization was not issued."
    );
  }

  const { data: result, error: claimError } = await supabase.rpc(
    "claim_mishtika_first_owner",
    {
      p_bootstrap_code: bootstrapCode,
    }
  );

  if (claimError) {
    throw new Error(
      `First Owner claim failed: ${claimError.message}`
    );
  }

  if (!result?.success || result?.role !== "owner") {
    throw new Error(
      result?.message || "First Owner claim was not confirmed."
    );
  }

  setStage("done");

  const { error: signOutError } = await supabase.auth.signOut();

  if (signOutError) {
    setMessage(
      "First Owner claim succeeded. Please sign out manually."
    );
    return;
  }

  setMessage(
    "First Owner claim succeeded. You have been signed out."
  );
};
