// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract SpeedRun {
    struct Challenge {
        address creator;
        string name;
        string description;
        uint256 prize;
        uint256 deadline;
        address topRunner;
        uint256 bestTime; // in seconds
        bool claimed;
        uint256 createdAt;
    }

    struct Run {
        address runner;
        uint256 challengeId;
        uint256 time; // seconds
        uint256 timestamp;
    }

    Challenge[] public challenges;
    Run[] public runs;
    mapping(address => uint256[]) private myRuns;
    mapping(address => uint256[]) private myCreated;

    function createChallenge(string calldata name, string calldata description, uint256 durationDays) external payable returns (uint256) {
        require(msg.value > 0, "Prize required");
        uint256 id = challenges.length;
        challenges.push(Challenge(msg.sender, name, description, msg.value, block.timestamp + durationDays * 1 days, address(0), type(uint256).max, false, block.timestamp));
        myCreated[msg.sender].push(id);
        return id;
    }

    function submitRun(uint256 challengeId, uint256 time) external {
        Challenge storage c = challenges[challengeId];
        require(block.timestamp < c.deadline, "Ended");
        require(time > 0, "Invalid time");
        uint256 id = runs.length;
        runs.push(Run(msg.sender, challengeId, time, block.timestamp));
        myRuns[msg.sender].push(id);
        if (time < c.bestTime) {
            c.bestTime = time;
            c.topRunner = msg.sender;
        }
    }

    function claimPrize(uint256 challengeId) external {
        Challenge storage c = challenges[challengeId];
        require(block.timestamp >= c.deadline, "Not ended");
        require(!c.claimed, "Already claimed");
        require(c.topRunner == msg.sender, "Not winner");
        c.claimed = true;
        payable(msg.sender).transfer(c.prize);
    }

    function getChallenge(uint256 id) external view returns (Challenge memory) { return challenges[id]; }
    function getMyRuns() external view returns (uint256[] memory) { return myRuns[msg.sender]; }
    function getMyCreated() external view returns (uint256[] memory) { return myCreated[msg.sender]; }
    function totalChallenges() external view returns (uint256) { return challenges.length; }
    function totalRuns() external view returns (uint256) { return runs.length; }
}
