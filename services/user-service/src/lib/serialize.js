// Never expose passwordHash.
function toPublicUser(user) {
  return { id: user.id, email: user.email, name: user.name, role: user.role, createdAt: user.createdAt };
}

module.exports = { toPublicUser };
