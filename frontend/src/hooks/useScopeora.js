import { useContext } from 'react'
import { ScopeoraContext } from '../context/ScopeoraContext'

export function useScopeora() {
  const context = useContext(ScopeoraContext)
  if (!context) {
    throw new Error('useScopeora must be used inside a ScopeoraProvider')
  }
  return context
}
