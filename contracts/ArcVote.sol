// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ArcVote {
    struct Proposal {
        address creator;
        string title;
        string description;
        uint256 yesVotes;
        uint256 noVotes;
        uint256 endTime;
        bool executed;
        uint256 createdAt;
    }

    Proposal[] public proposals;
    mapping(uint256 => mapping(address => bool)) public voted;
    mapping(uint256 => mapping(address => bool)) public voteChoice;

    event ProposalCreated(uint256 indexed id, address creator, string title);
    event Voted(uint256 indexed id, address voter, bool support);

    function create(string calldata title, string calldata desc, uint256 durationHours) external {
        require(durationHours > 0 && durationHours <= 720, "1-720 hours");
        proposals.push(Proposal(msg.sender, title, desc, 0, 0, block.timestamp + durationHours * 1 hours, false, block.timestamp));
        emit ProposalCreated(proposals.length - 1, msg.sender, title);
    }

    function vote(uint256 id, bool support) external {
        Proposal storage p = proposals[id];
        require(block.timestamp < p.endTime, "Voting ended");
        require(!voted[id][msg.sender], "Already voted");
        voted[id][msg.sender] = true;
        voteChoice[id][msg.sender] = support;
        if (support) p.yesVotes++; else p.noVotes++;
        emit Voted(id, msg.sender, support);
    }

    function getProposal(uint256 id) external view returns (Proposal memory) { return proposals[id]; }
    function hasVoted(uint256 id, address user) external view returns (bool, bool) {
        return (voted[id][user], voteChoice[id][user]);
    }
    function totalProposals() external view returns (uint256) { return proposals.length; }
    function isActive(uint256 id) external view returns (bool) { return block.timestamp < proposals[id].endTime; }
}
