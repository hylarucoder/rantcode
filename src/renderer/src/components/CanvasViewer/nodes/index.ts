import type { NodeTypes } from '@xyflow/react'
import { TextNode } from './TextNode'
import { GroupNode } from './GroupNode'
import { FileNode } from './FileNode'
import { LinkNode } from './LinkNode'

export const nodeTypes: NodeTypes = {
  textNode: TextNode,
  groupNode: GroupNode,
  fileNode: FileNode,
  linkNode: LinkNode
}

export { TextNode, GroupNode, FileNode, LinkNode }
