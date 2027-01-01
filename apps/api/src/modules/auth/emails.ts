import type { Mail } from "../../lib/mailer.js";

// Plain-text emails. The interface language is still open (REQ-GLB-009), so
// these are short English texts for now.

export function verifyEmailMail(to: string, link: string, hours: number): Mail {
  return {
    to,
    subject: "Confirm your email",
    text: `Open this link to confirm your email address:\n\n${link}\n\nThe link works once and expires in ${hours} hours. If you did not register, ignore this email.`,
  };
}

export function alreadyRegisteredMail(to: string, loginUrl: string): Mail {
  return {
    to,
    subject: "Someone tried to register with your email",
    text: `Someone tried to create a new account with this email address, but you already have one.\n\nIf it was you, log in here: ${loginUrl}\nIf you forgot your password, use "Forgot password" on that page.\nIf it was not you, you can ignore this email.`,
  };
}

export function resetPasswordMail(to: string, link: string, minutes: number): Mail {
  return {
    to,
    subject: "Reset your password",
    text: `Open this link to choose a new password:\n\n${link}\n\nThe link works once and expires in ${minutes} minutes. If you did not ask for this, ignore this email; your password stays the same.`,
  };
}

export function passwordChangedMail(to: string): Mail {
  return {
    to,
    subject: "Your password was changed",
    text: "The password of your account was just changed and all other devices were logged out.\n\nIf this was not you, reset your password now and contact the administrator.",
  };
}

export function accountLockedMail(to: string, minutes: number): Mail {
  return {
    to,
    subject: "Your account was locked after wrong passwords",
    text: `There were several wrong password attempts on your account, so it is locked for ${minutes} minutes.\n\nIf this was not you, someone may be guessing your password. Consider resetting it.`,
  };
}

export function sessionReuseMail(to: string): Mail {
  return {
    to,
    subject: "Security alert: a login was ended",
    text: "We saw an old login key being used again, which can mean it was copied. To be safe, that login was ended.\n\nIf you did not expect this, change your password.",
  };
}

export function invitationMail(to: string, name: string, link: string, hours: number): Mail {
  return {
    to,
    subject: "Your account is ready: set your password",
    text: `Hello ${name},\n\nAn account was created for you. Open this link to choose your password:\n\n${link}\n\nThe link works once and expires in ${hours} hours. If you did not expect this email, ignore it.`,
  };
}

export function subjectsAddedMail(to: string, name: string, courseTitle: string, subjects: string[], link: string): Mail {
  return {
    to,
    subject: `You can now add lessons to ${courseTitle}`,
    text: `Hello ${name},\n\nYou were added as an instructor.\n\nCourse: ${courseTitle}\n${subjects.length === 1 ? "Subject" : "Subjects"}: ${subjects.join(", ")}\n\nLog in to add lessons and videos: ${link}`,
  };
}
