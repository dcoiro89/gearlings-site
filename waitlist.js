// Waitlist forms. Sign-ups go to a Google Sheet through the script in google-sheet/Code.gs.
// The script's web app address goes in data-endpoint on the "full" form in index.html.
{
  const byId = id => document.getElementById(id);
  const CONTACT = 'dan@gearlingworks.com';

  // The short form at the top carries the email down to the full form.
  byId('quick').addEventListener('submit', e => {
    e.preventDefault();
    byId('w-email').value = byId('q-email').value;
    byId('waitlist').scrollIntoView();
    byId('w-name').focus({ preventScroll: true });
  });

  byId('full').addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target;
    const button = form.querySelector('button');
    const say = text => {
      byId('w-msg').textContent = text;
      byId('w-msg').hidden = false;
    };

    if (!form.dataset.endpoint) {
      say("Sign-ups aren't open yet, so nothing was sent. Please email " + CONTACT + " and we'll add you to the list.");
      return;
    }

    button.disabled = true;
    say('Adding you to the list...');
    try {
      const response = await fetch(form.dataset.endpoint, {
        method: 'POST',
        body: new URLSearchParams(new FormData(form)),
      });
      const result = await response.json();
      if (result.ok) {
        form.reset();
        say("Thanks, you're on the list! We'll email you when camps open.");
      } else if (result.error === 'email') {
        say("That email address doesn't look right. Please check it and try again.");
      } else {
        throw new Error('Sign-up not saved');
      }
    } catch {
      say("Something went wrong and we couldn't confirm your sign-up. Please try again, or email " + CONTACT + '.');
    } finally {
      button.disabled = false;
    }
  });
}
